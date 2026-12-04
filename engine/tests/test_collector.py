import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from flipfinder.models import CollectionResult, SourceReport
from flipfinder.pipeline import publish
from flipfinder.sources.collector import AccessBlocked, check_access, navigate, parse_product


def product(currency="NZD", region="Auckland"):
    return {
        "@type": "Product",
        "name": "Public camera",
        "model": "Model 1",
        "image": "https://trademe.tmcdn.co.nz/photoserver/full/1.jpg",
        "additionalProperty": [{"name": "kit", "value": "body"}],
        "offers": {
            "priceCurrency": currency,
            "price": "123.45",
            "availability": "InStock",
            "itemCondition": "UsedCondition",
            "seller": {"address": {"addressRegion": region, "addressLocality": "City"}},
        },
    }


@pytest.mark.parametrize(
    "market,url",
    [
        ("trademe", "https://www.trademe.co.nz/a/marketplace/listing/123"),
        ("facebook", "https://www.facebook.com/marketplace/item/123"),
    ],
)
def test_public_product_fixture_preserves_explicit_evidence_and_unknowns(market, url):
    item = parse_product(
        market,
        url,
        [{"@graph": [product()]}],
        "A public product description",
        "Shipping from $8.99",
    )
    assert item.price_cents == 12345 and item.model == "Model 1"
    assert item.delivery_cents is None and item.condition is None and item.functional is None
    assert item.description == "A public product description" and item.specifications == {
        "kit": "body"
    }
    assert len(item.images) == 1 and item.availability == "active"
    assert parse_product(market, url, [product("USD")], "", "") is None
    assert parse_product(market, url, [product(region="China, International")], "", "") is None
    with pytest.raises(ValueError):
        parse_product(market, url, [], "", "")


def test_denial_stops_without_followup_navigation():
    page = MagicMock()
    page.goto = AsyncMock()
    page.url = "https://www.facebook.com/login/"
    page.goto.return_value.status = 200
    page.locator.return_value.inner_text = AsyncMock(return_value="Log in")
    with pytest.raises(AccessBlocked):
        asyncio.run(
            navigate(page, "https://www.facebook.com/marketplace/auckland/search?query=camera")
        )
    assert page.goto.await_count == 1
    for status, url, text in [
        (403, "https://www.trademe.co.nz", ""),
        (429, "https://www.trademe.co.nz", ""),
        (200, "https://www.trademe.co.nz", "Verify you are human"),
    ]:
        with pytest.raises(AccessBlocked):
            check_access(status, url, text)


def test_partial_collection_preserves_history_and_does_not_claim_complete_scan(tmp_path):
    item = parse_product(
        "trademe", "https://www.trademe.co.nz/a/marketplace/listing/123", [product()], "", ""
    )
    stamp = "2026-12-04T00:00:00Z"
    reports = [
        SourceReport(
            marketplace="trademe",
            status="success",
            attempted_at=stamp,
            last_success_at=stamp,
            count=1,
            message="Verified sample",
        ),
        SourceReport(
            marketplace="facebook",
            status="blocked",
            attempted_at=stamp,
            count=0,
            message="Login required",
        ),
    ]
    database = tmp_path / "history.sqlite"
    output = tmp_path / "out.json"
    first = publish(database, output, collection=CollectionResult(listings=[item], reports=reports))
    assert first["source_status"] == "partial" and first["last_scan_completed_at"] is None
    assert first["listings"][0]["price_cents"] == 12345
    failed = [
        report.model_copy(update={"status": "error", "count": 0, "last_success_at": None})
        for report in reports
    ]
    second = publish(database, output, collection=CollectionResult(listings=[], reports=failed))
    assert second["listings"] == first["listings"]
    assert second["source_reports"][0]["last_success_at"] == stamp
    assert json.loads(output.read_text())["source_health"]["facebook"] == "error"


def test_only_complete_collection_advances_full_scan_timestamp(tmp_path):
    stamp = "2026-12-04T00:00:00Z"
    items = [
        parse_product(market, url, [product()], "", "")
        for market, url in [
            ("trademe", "https://www.trademe.co.nz/a/marketplace/listing/123"),
            ("facebook", "https://www.facebook.com/marketplace/item/123"),
        ]
    ]
    reports = [
        SourceReport(
            marketplace=item.marketplace,
            status="success",
            attempted_at=stamp,
            last_success_at=stamp,
            count=1,
            message="Verified",
        )
        for item in items
    ]
    database = tmp_path / "history.sqlite"
    output = tmp_path / "out.json"
    success = publish(
        database, output, collection=CollectionResult(listings=items, reports=reports)
    )
    assert success["source_status"] == "collected" and success["last_scan_completed_at"]
    partial = publish(
        database,
        output,
        collection=CollectionResult(
            listings=[items[0]],
            reports=[reports[0], reports[1].model_copy(update={"status": "blocked", "count": 0})],
        ),
    )
    assert partial["last_scan_completed_at"] == success["last_scan_completed_at"]
    assert publish(database, output)["last_scan_completed_at"] is None
