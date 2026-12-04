from datetime import date, timedelta

from flipfinder.models import Listing
from flipfinder.ranking import rank_listing
from flipfinder.valuation import value_listing

TODAY = date(2026, 12, 4)


def candidate(**changes):
    return Listing.model_validate(
        dict(
            id="target",
            availability="active",
            marketplace="trademe",
            title="Functional camera",
            url="https://www.trademe.co.nz/a/listing/1",
            price_cents=10000,
            delivery_cents=1000,
            selling_delivery_cents=500,
            fees_cents=600,
            repair_cents=200,
            other_cents=100,
            work_minutes=5,
            work_description="Clean exterior",
            value_uplift_cents=1000,
            observed_on=TODAY,
        )
        | changes
    )


def valuation(**changes):
    return (
        dict(
            selling_days=5,
            resale_cents=20000,
            verified_sale_count=5,
            asking_count=5,
            confidence="medium",
        )
        | changes
    )


def test_every_cost_and_unknown_delivery():
    result = rank_listing(candidate(), valuation(), TODAY)
    assert result["net_profit_cents"] == 7600
    assert result["upfront_cents"] == 11300
    assert result["profit_per_day_cents"] == 1520
    assert result["incremental_profit_cents"] == 800
    for field in [
        "delivery_cents",
        "selling_delivery_cents",
        "fees_cents",
        "repair_cents",
        "other_cents",
    ]:
        assert rank_listing(candidate(**{field: None}), valuation(), TODAY)["score_cents"] is None
        assert (
            rank_listing(
                candidate(**{field: getattr(candidate(), field) + 100}), valuation(), TODAY
            )["net_profit_cents"]
            == 7500
        )


def test_uncertainty_slow_sales_saturation_and_effort_never_improve_rank():
    base = rank_listing(candidate(), valuation(), TODAY)["score_cents"]
    for changes in [{"confidence": "low"}, {"selling_days": 30}, {"asking_count": 50}]:
        assert rank_listing(candidate(), valuation(**changes), TODAY)["score_cents"] < base
    assert rank_listing(candidate(work_minutes=10), valuation(), TODAY)["score_cents"] < base
    for changes in [
        {"work_minutes": 11},
        {"work_minutes": None},
        {"work_description": None},
        {"observed_on": TODAY - timedelta(days=8)},
        {"observed_on": None},
    ]:
        assert rank_listing(candidate(**changes), valuation(), TODAY)["score_cents"] is None
    assert rank_listing(candidate(), valuation(selling_days=None), TODAY)["score_cents"] is None
    assert rank_listing(candidate(location="Far away"), valuation(), TODAY) == rank_listing(
        candidate(location="Next door"), valuation(), TODAY
    )


def test_sale_time_requires_dated_matching_verified_evidence():
    target = candidate(
        model="X", category="cameras", condition="good", functional=True, specialist_repair=False
    )
    observations = [
        target.model_copy(
            update={
                "id": str(i),
                "evidence_kind": "verified_sale",
                "sold_price_cents": 20000,
                "listed_on": TODAY - timedelta(days=days),
                "sold_on": TODAY,
            }
        )
        for i, days in enumerate([1, 5, 10, 20])
    ]
    assert value_listing(target, observations, TODAY)["selling_days"] == 10
    assert (
        value_listing(
            target, [x.model_copy(update={"listed_on": None}) for x in observations], TODAY
        )["selling_days"]
        is None
    )
