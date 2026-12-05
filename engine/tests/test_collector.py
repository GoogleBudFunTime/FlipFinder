import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from flipfinder import cli
from flipfinder.models import CollectionResult, SourceReport
from flipfinder.pipeline import publish
from flipfinder.sources import collector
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


def test_category_budgets_identity_and_deduplication(monkeypatch):
    page = MagicMock()
    page.locator.return_value.first.wait_for = AsyncMock()
    page.locator.return_value.count = AsyncMock(return_value=0)
    page.locator.return_value.all_text_contents = AsyncMock(return_value=[json.dumps(product())])

    async def go(page, url):
        page.url = url
        return ""

    async def links(*args):
        index = list(collector.SEEDS["trademe"].values()).index(page.url)
        category = list(collector.CATEGORIES)[index]
        slug = (
            "home-living/lounge-dining-hall"
            if category == "furniture"
            else collector.CATEGORIES[category][0]
        )
        urls = [
            f"https://www.trademe.co.nz/a/marketplace/{slug}/listing/{index * 10 + i}"
            for i in range(1, 4)
        ]
        return urls + [urls[0], "https://www.trademe.co.nz/a/marketplace/pets/listing/999"]

    page.locator.return_value.evaluate_all = links
    monkeypatch.setattr(collector, "navigate", go)
    monkeypatch.setattr(collector, "MAX_DETAILS_PER_CATEGORY", 2)
    items, coverage = asyncio.run(collector.collect_source(page, "trademe"))
    assert len(items) == 28 and len(coverage) == 14
    assert {
        "cameras",
        "bicycles",
        "appliances",
        "tools",
        "sports",
        "garden",
        "musical_equipment",
    } <= set(collector.CATEGORIES)
    assert {item.category for item in items} == set(collector.CATEGORIES)
    assert all(
        report.discovered == 3 and report.visited == report.count == 2 for report in coverage
    )
    assert all(report.status == "success" for report in coverage)


def test_observed_koru_dom_requires_explicit_buy_now_and_nz_location():
    fields = {
        "title": "Sony camera",
        "price": "$2,150",
        "description": "Used camera body",
        "images": [],
    }
    text = "Seller located in Dunedin, Otago\nCondition:\nUsed\nFree shipping within New Zealand"
    item = collector.parse_trademe_dom(
        "https://www.trademe.co.nz/a/marketplace/listing/123", text, fields, "electronics"
    )
    assert item.price_cents == 215000 and item.category == "electronics"
    assert item.delivery_cents == 0 and item.source_condition == "Used"
    assert item.condition is None and item.model is None and item.functional is None
    assert (
        collector.parse_trademe_dom(
            item.url, "Seller located in London, International", fields, "electronics"
        )
        is None
    )
    with pytest.raises(ValueError):
        collector.parse_trademe_dom(item.url, text, fields | {"price": None}, "electronics")


def test_category_errors_preserve_other_categories_and_access_blocks_stop_source(monkeypatch):
    page = MagicMock()
    page.locator.return_value.first.wait_for = AsyncMock()
    page.locator.return_value.evaluate_all = AsyncMock(return_value=[])

    async def go(page, url):
        if "/computers" in url:
            raise ValueError("unsupported page")
        page.url = url
        return ""

    monkeypatch.setattr(collector, "navigate", go)
    items, coverage = asyncio.run(collector.collect_source(page, "trademe"))
    assert items == [] and len(coverage) == 14
    assert coverage[1].status == "error" and coverage[2].status == "error"
    assert "No supported fixed-price" in coverage[2].message
    blocked = AsyncMock(side_effect=AccessBlocked("Login"))
    monkeypatch.setattr(collector, "navigate", blocked)
    items, coverage = asyncio.run(collector.collect_source(page, "facebook"))
    assert items == [] and len(coverage) == 1 and coverage[0].status == "blocked"
    assert blocked.await_count == 1


def test_category_diagnostics_reach_actions_logs_and_summary(monkeypatch, tmp_path, capsys):
    result = CollectionResult(
        listings=[],
        reports=[
            SourceReport(
                marketplace=market,
                status="blocked",
                attempted_at="2026-12-04T00:00:00Z",
                count=0,
                message="Access stopped",
                coverage=[
                    {
                        "category": "electronics",
                        "status": "blocked",
                        "discovered": 0,
                        "visited": 0,
                        "count": 0,
                        "message": "Login required",
                    }
                ],
            )
            for market in ("trademe", "facebook")
        ],
    )
    summary = tmp_path / "summary.md"
    monkeypatch.setattr(cli, "collect", AsyncMock(return_value=result))
    monkeypatch.setattr(
        "sys.argv",
        [
            "flipfinder",
            "--collect",
            "--database",
            str(tmp_path / "history.sqlite"),
            "--output",
            str(tmp_path / "out.json"),
        ],
    )
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    cli.main()
    assert "electronics: blocked" in capsys.readouterr().out
    assert "facebook / electronics: **blocked**" in summary.read_text()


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
