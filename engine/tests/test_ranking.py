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


def test_evidence_support_and_capital_efficiency_over_headline_profit():
    base = rank_listing(candidate(), valuation(), TODAY)
    thin = valuation(confidence="low", verified_sale_count=2, asking_count=98, resale_cents=60000)
    uncertain = rank_listing(candidate(), thin, TODAY)
    assert uncertain["profit_per_day_cents"] > base["profit_per_day_cents"]
    assert uncertain["score_cents"] < base["score_cents"]
    assert (
        rank_listing(candidate(), valuation(dated_sale_count=3), TODAY)["score_cents"]
        < base["score_cents"]
    )
    expensive = rank_listing(candidate(price_cents=30000), valuation(resale_cents=40000), TODAY)
    assert expensive["net_profit_cents"] == base["net_profit_cents"]
    assert expensive["profit_per_day_cents"] == base["profit_per_day_cents"]
    assert expensive["score_cents"] < base["score_cents"]
    outliers = valuation(
        verified_sale_count=100,
        comparables=[{"evidence_kind": "verified_sale", "retained_for_price": False}] * 100,
    )
    assert rank_listing(candidate(), outliers, TODAY)["score_cents"] == 0
    assert "not measured sale probability" in base["reason"]


def test_zero_loss_safe_integer_and_unsupported_confidence():
    for resale, net in [(12400, 0), (10000, -2400)]:
        result = rank_listing(candidate(), valuation(resale_cents=resale), TODAY)
        assert result["net_profit_cents"] == net
        assert result["profit_per_day_cents"] == net // 5
        assert result["score_cents"] == 0
    free = candidate(
        price_cents=0,
        delivery_cents=0,
        selling_delivery_cents=0,
        fees_cents=0,
        repair_cents=0,
        other_cents=0,
        work_minutes=0,
    )
    result = rank_listing(free, valuation(), TODAY)
    assert result["upfront_cents"] == 0
    assert result["net_profit_cents"] == 20000
    assert 0 < result["score_cents"] <= result["profit_per_day_cents"]
    assert (
        rank_listing(candidate(price_cents=9007199254740991), valuation(), TODAY)["score_cents"]
        is None
    )
    assert (
        rank_listing(candidate(), valuation(confidence="insufficient"), TODAY)["score_cents"]
        is None
    )


def test_net_profit_does_not_require_turnover_or_recommendation_qualification():
    target = candidate()
    value = valuation(
        selling_days=None, category_qualified=False, qualification_reason="Time evidence unknown"
    )
    result = rank_listing(target, value, TODAY)
    assert result["net_profit_cents"] == 7600
    assert result["upfront_cents"] == 11300
    assert result["profit_per_day_cents"] is None and result["score_cents"] is None
    assert "selling time is unknown" in result["reason"]
    assert rank_listing(candidate(delivery_cents=None), value, TODAY)["net_profit_cents"] is None
    assert rank_listing(candidate(work_minutes=None), value, TODAY)["net_profit_cents"] == 7600
    assert (
        rank_listing(target, valuation(resale_cents=10000, selling_days=None), TODAY)[
            "net_profit_cents"
        ]
        == -2400
    )
