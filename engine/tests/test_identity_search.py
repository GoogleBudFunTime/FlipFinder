import asyncio
import sqlite3
from datetime import date
from unittest.mock import AsyncMock, MagicMock

import flipfinder.sources.collector as collector
from flipfinder.models import Listing
from flipfinder.sources.identity import enrich_identity
from flipfinder.valuation import same_identity, value_listing


def item(identifier="0", **changes):
    return Listing.model_validate(
        dict(
            id=identifier,
            marketplace="trademe",
            title="Canon EOS 80D",
            url=f"https://www.trademe.co.nz/a/marketplace/electronics-photography/digital-cameras/digital-slr/canon/listing/{identifier}",
            price_cents=10000,
            delivery_cents=None,
            location="Auckland",
            availability="active",
            description="In good condition. Fully working. No repairs required.",
            observed_on=date.today(),
        )
        | changes
    )


def test_source_identity_faults_bundles_and_unknown_costs():
    camera = enrich_identity(item())
    assert camera.model == "Canon EOS 80D"
    assert camera.category == "cameras"
    assert camera.condition == "good"
    assert camera.functional is True and camera.specialist_repair is False
    assert camera.delivery_cents is None and camera.work_minutes is None
    assert camera.fees_cents is None and camera.repair_cents is None
    assert same_identity(camera, enrich_identity(item("1", title="Canon EOS80D")))
    assert not same_identity(
        camera, enrich_identity(item("2", title="Canon EOS 80D with 50mm lens"))
    )
    assert not same_identity(
        camera, enrich_identity(item("3", title="Canon EOS 80D Body+Battery Grip"))
    )
    assert enrich_identity(item(title="Replacement strap for Canon EOS 80D")).model is None
    assert (
        enrich_identity(item(title="Strap for Canon EOS 80D", model="Canon EOS 80D")).model is None
    )
    assert enrich_identity(item(description="Not fully working.")).functional is False
    assert enrich_identity(item(description="Not in good condition.")).condition is None
    faulty = enrich_identity(
        item(description="Good condition. Fully working except intermittent flash error 5.")
    )
    assert faulty.functional is False
    assert value_listing(faulty, [camera], date.today())["resale_cents"] is None
    unknown = enrich_identity(item(description="Good condition. Working status not tested."))
    assert unknown.functional is None
    explicit = enrich_identity(
        item(title="Useful machine", description="Model: Shredder 20\nGood condition.")
    )
    assert explicit.model == "Shredder 20"
    labelled = enrich_identity(
        item(
            title="CANON CAMERA EOS80D(W)WITH LENS",
            description="Brand: CANON\n\nMake: EOS80D\n\nCondition: PREOWNED BUT GOOD",
        )
    )
    assert labelled.model == "CANON EOS80D" and labelled.condition == "good"
    assert labelled.functional is None
    phone = enrich_identity(item(title="Apple iPhone 13 Pro 256 GB", description="Good condition."))
    assert phone.specifications["capacity"] == "256GB"
    oled = enrich_identity(item(title="NINTENDO SWITCH HEG-001 (OLED)"))
    assert oled.model == "Nintendo Switch OLED"
    assert same_identity(
        oled, enrich_identity(item(title="NINTENDO SWITCH HEG-001 (OLED)", model="HEG-001"))
    )
    assert not same_identity(oled, enrich_identity(item(title="Nintendo Switch")))
    assert not same_identity(
        enrich_identity(item(title="Nintendo Switch")),
        enrich_identity(item(title="Nintendo Switch Zelda Tears of the Kingdom Edition")),
    )


def test_targeted_search_is_bounded_matched_cached_and_refreshable(tmp_path, monkeypatch):
    target = enrich_identity(item())
    page = MagicMock()
    page.url = "https://www.trademe.co.nz/a/marketplace/search?search_string=Canon%20EOS%2080D"
    page.locator.return_value.first.wait_for = AsyncMock()
    links = [item(str(x)).url + "?rsqid=tracking" for x in range(7)]
    page.locator.return_value.evaluate_all = AsyncMock(return_value=links + links)
    navigate = AsyncMock()
    read = AsyncMock(
        side_effect=lambda _p, _m, url, _c: enrich_identity(item(url.rsplit("/", 1)[-1]))
    )
    monkeypatch.setattr(collector, "navigate", navigate)
    monkeypatch.setattr(collector, "read_listing", read)
    database = tmp_path / "history.sqlite"
    found, reports = asyncio.run(collector.collect_comparables(page, [target], database))
    assert len(found) == 5 and read.await_count == 5
    assert reports[0].discovered == 7 and reports[0].visited == 5
    assert reports[0].status == "success" and "not verified sales" in reports[0].message
    assert all(same_identity(target, other) for other in found)
    found, reports = asyncio.run(collector.collect_comparables(page, [target], database))
    assert found == [] and reports[0].visited == 0 and "Cached search" in reports[0].message
    assert navigate.await_count == 1
    with sqlite3.connect(database) as connection:
        connection.execute(
            "UPDATE comparable_searches SET attempted_at='2000-01-01T00:00:00+00:00'"
        )
    asyncio.run(collector.collect_comparables(page, [target], database))
    assert navigate.await_count == 2
    read.side_effect = lambda _p, _m, _url, _c: enrich_identity(item("1"))
    found, reports = asyncio.run(
        collector.collect_comparables(page, [target], tmp_path / "duplicate-ids.sqlite")
    )
    assert len(found) == 1 and reports[0].count == 1 and reports[0].status == "partial"


def test_attribute_comparisons_require_recorded_type_material_and_all_dimensions():
    table = enrich_identity(
        item(
            title="Dining table",
            url="https://www.trademe.co.nz/a/marketplace/home-living/lounge-dining-hall/tables/listing/0",
            description="Good condition.\nMaterial: Oak\nWidth: 120 cm\n"
            "Height: 75 cm\nDepth: 80 cm",
        )
    )
    assert table.model is None and table.category == "furniture"
    others = [
        table.model_copy(update={"id": str(x), "url": table.url[:-1] + str(x)}) for x in range(1, 6)
    ]
    result = value_listing(table, others, date.today())
    assert result["resale_cents"] == 8000 and result["category_qualified"] is False
    assert result["selling_days"] is None
    for key in ("material", "width_cm", "height_cm", "depth_cm", "product_type"):
        altered = table.model_copy(
            update={"specifications": table.specifications | {key: "different"}}
        )
        assert not same_identity(table, altered)
        missing = {k: v for k, v in table.specifications.items() if k != key}
        assert not same_identity(table, table.model_copy(update={"specifications": missing}))


def test_access_denial_stops_searches_and_wrong_variants_never_match(tmp_path, monkeypatch):
    target = enrich_identity(item())
    page = MagicMock()
    page.url = "https://www.trademe.co.nz/a/marketplace/search"
    page.locator.return_value.first.wait_for = AsyncMock()
    page.locator.return_value.evaluate_all = AsyncMock(return_value=[item("1").url])
    monkeypatch.setattr(collector, "navigate", AsyncMock())
    monkeypatch.setattr(
        collector,
        "read_listing",
        AsyncMock(return_value=enrich_identity(item("1", title="Canon EOS 90D"))),
    )
    found, reports = asyncio.run(
        collector.collect_comparables(page, [target], tmp_path / "variants.sqlite")
    )
    assert found == [] and reports[0].count == 0 and reports[0].status == "partial"
    navigate = AsyncMock(side_effect=collector.AccessBlocked())
    monkeypatch.setattr(collector, "navigate", navigate)
    other = enrich_identity(item("2", title="Nikon D750", model=None))
    found, reports = asyncio.run(
        collector.collect_comparables(page, [target, other], tmp_path / "denied.sqlite")
    )
    assert found == [] and len(reports) == 1 and reports[0].status == "blocked"
    assert navigate.await_count == 1
    asyncio.run(collector.collect_comparables(page, [target, other], tmp_path / "denied.sqlite"))
    assert navigate.await_count == 1


def test_distinct_identity_search_budget_rotates_past_cached_queries(tmp_path, monkeypatch):
    candidates = [enrich_identity(item(str(x), model=f"Device {x}")) for x in range(6)]
    page = MagicMock()
    page.url = "https://www.trademe.co.nz/a/marketplace/search"
    page.locator.return_value.first.wait_for = AsyncMock()
    page.locator.return_value.evaluate_all = AsyncMock(return_value=[])
    navigate = AsyncMock()
    monkeypatch.setattr(collector, "navigate", navigate)
    found, reports = asyncio.run(
        collector.collect_comparables(page, candidates, tmp_path / "budget.sqlite")
    )
    assert found == [] and len(reports) == 4 and navigate.await_count == 4
    found, reports = asyncio.run(
        collector.collect_comparables(page, [], tmp_path / "budget.sqlite")
    )
    assert found == [] and len(reports) == 2 and navigate.await_count == 6
