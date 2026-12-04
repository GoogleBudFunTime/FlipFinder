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
        {"specialist_repair": None},
        {"functional": None},
        {"functional": False},
        {"condition": "poor"},
        {"model": None},
    ],
)
def test_excludes_speculative_subjective_and_unknown_functionality(changes):
    assert (
        value_listing(listing().model_copy(update=changes), evidence([20000] * 5), TODAY)[
            "resale_cents"
        ]
        is None
    )


def test_new_category_needs_objective_cheap_quick_evidence_not_a_name():
    target = listing(category="office_equipment", model="Shredder 20", work_minutes=0)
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
