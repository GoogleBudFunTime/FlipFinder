from datetime import date, timedelta

import pytest
from flipfinder.models import Listing
from flipfinder.valuation import value_listing

TODAY = date(2026, 12, 4)


def listing(identity="target", **changes):
    return Listing.model_validate(
        dict(
            id=identity,
            availability="active",
            marketplace="trademe",
            title="Camera",
            url=f"https://www.trademe.co.nz/a/listing/{identity}",
            price_cents=10000,
            model="Camera X",
            specifications={"lens": "kit"},
            condition="good",
            category="cameras",
            functional=True,
            specialist_repair=False,
            observed_on=TODAY,
        )
        | changes
    )


def evidence(prices, verified=True):
    return [
        listing(
            str(index),
            **(
                {"evidence_kind": "verified_sale", "sold_price_cents": price, "sold_on": TODAY}
                if verified
                else {"price_cents": price}
            ),
        )
        for index, price in enumerate(prices)
    ]


def test_exact_model_condition_specs_and_freshness():
    target = listing()
    for changes in [
        {"model": "Camera Y"},
        {"condition": "fair"},
        {"specifications": {"lens": "body"}},
        {"observed_on": TODAY - timedelta(days=31)},
        {"observed_on": TODAY + timedelta(days=1)},
    ]:
        comparisons = [item.model_copy(update=changes) for item in evidence([20000] * 3)]
        assert value_listing(target, comparisons, TODAY)["resale_cents"] is None
    result = value_listing(target, evidence([20000, 21000, 22000, 1000000]), TODAY)
    assert result["resale_cents"] == 18900
    assert result["outliers_removed"] == 1
    assert result["verified_sale_count"] == 4


def test_sparse_asks_never_become_verified_sales_and_duplicate_ids_do_not_inflate_counts():
    assert value_listing(listing(), evidence([20000] * 2), TODAY)["resale_cents"] is None
    asks = evidence([20000] * 5, False)
    result = value_listing(listing(), asks + asks, TODAY)
    assert result["resale_cents"] == 16000
    assert result["verified_sale_count"] == 0
    assert result["asking_count"] == 5
    assert result["confidence"] == "low"
    assert (
        value_listing(
            listing(),
            [item.model_copy(update={"sold_on": None}) for item in evidence([20000] * 3)],
            TODAY,
        )["resale_cents"]
        is None
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"category": "art"},
        {"category": "luxury"},
        {"category": "collectibles"},
        {"specialist_repair": True},
        {"functional": False},
        {"condition": "poor"},
        {"model": None},
    ],
)
def test_excludes_speculative_subjective_and_known_nonfunctional_goods(changes):
    assert (
        value_listing(listing().model_copy(update=changes), evidence([20000] * 5), TODAY)[
            "resale_cents"
        ]
        is None
    )


def test_new_category_needs_objective_cheap_quick_evidence_not_a_name():
    target = listing(category="office_equipment", model="Shredder 20", work_minutes=0)
    for changes in ({"functional": None}, {"specialist_repair": None}):
        assessed = value_listing(listing().model_copy(update=changes), evidence([20000] * 5), TODAY)
        assert assessed["resale_cents"] == 18000
        assert assessed["category_qualified"] is False
    comparisons = [
        x.model_copy(
            update={
                "category": target.category,
                "model": target.model,
                "listed_on": TODAY - timedelta(days=7),
            }
        )
        for x in evidence([20000] * 3)
    ]
    result = value_listing(target, comparisons, TODAY)
    assert result["category_qualified"] is True
    assert result["selling_days"] == 7
    assert result["resale_cents"] == 18000
    for changes in (
        {"work_minutes": None},
        {"work_minutes": 11},
        {"price_cents": 50001},
        {"functional": None},
        {"title": "Camera for parts"},
        {"description": "Fine art investment piece"},
    ):
        assert (
            value_listing(target.model_copy(update=changes), comparisons, TODAY)[
                "category_qualified"
            ]
            is False
        )
    assert value_listing(target, comparisons[:2], TODAY)["category_qualified"] is False
    slow = [x.model_copy(update={"listed_on": TODAY - timedelta(days=31)}) for x in comparisons]
    assert value_listing(target, slow, TODAY)["category_qualified"] is False
    assert (
        value_listing(
            listing(title="Antique camera", work_minutes=0), evidence([20000] * 3), TODAY
        )["resale_cents"]
        is None
    )


def test_retained_provenance_sources_outliers_and_dated_sales_are_distinct():
    sales = [
        x.model_copy(
            update={
                "listed_on": TODAY - timedelta(days=days),
                "observed_on": TODAY - timedelta(days=2),
            }
        )
        for x, days in zip(evidence([20000, 21000, 22000]), [0, 5, 9], strict=True)
    ]
    outlier = listing(
        "outlier",
        marketplace="facebook",
        url="https://www.facebook.com/marketplace/item/42",
        evidence_kind="verified_sale",
        sold_price_cents=1000000,
        sold_on=TODAY,
        listed_on=TODAY - timedelta(days=100),
    )
    ask = listing(
        "ask",
        marketplace="facebook",
        url="https://www.facebook.com/marketplace/item/43",
        price_cents=19000,
    )
    result = value_listing(listing(), sales + [outlier, ask, ask, listing()], TODAY)
    assert result["evidence_as_of"] == (TODAY - timedelta(days=2)).isoformat()
    assert result["verified_sale_count"] == 4
    assert result["active_competitors"] == 1
    assert result["dated_sale_count"] == 3
    assert result["time_basis"] == "verified_sale_durations"
    assert result["selling_days"] == 9
    assert result["source_counts"] == {
        "facebook": {"verified_sales": 1, "asking_prices": 1},
        "trademe": {"verified_sales": 3, "asking_prices": 0},
    }
    records = {x["listing_id"]: x for x in result["comparables"]}
    assert len(records) == 5
    assert "target" not in records
    assert records["outlier"]["retained_for_price"] is False
    assert records["outlier"]["supports_duration"] is False
    assert records["ask"]["retained_for_price"] is False
    assert records["0"]["supports_duration"] is True
    assert records["0"]["url"] == sales[0].url
    assert "not a market-wide" in result["time_reason"]
    assert value_listing(listing(), list(reversed(sales + [outlier, ask])), TODAY) == result


def test_asking_competition_never_becomes_sale_time_and_invalid_dates_do_not_help():
    asks = evidence([20000] * 5, False)
    result = value_listing(listing(), asks, TODAY)
    assert result["resale_cents"] == 16000
    assert result["selling_days"] is None
    assert result["time_basis"] == "unknown"
    assert result["active_competitors"] == 5
    assert result["dated_sale_count"] == 0
    assert all(
        x["retained_for_price"] and not x["supports_duration"] for x in result["comparables"]
    )
    sales = [
        x.model_copy(update={"listed_on": TODAY - timedelta(days=7)}) for x in evidence([20000] * 3)
    ]
    sales[0] = sales[0].model_copy(update={"listed_on": TODAY + timedelta(days=1)})
    result = value_listing(listing(), sales, TODAY)
    assert result["selling_days"] is None
    assert result["dated_sale_count"] == 2
    same_day = [x.model_copy(update={"listed_on": TODAY}) for x in sales]
    assert value_listing(listing(), same_day, TODAY)["selling_days"] == 1
