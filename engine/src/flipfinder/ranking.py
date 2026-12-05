from datetime import date

from flipfinder.models import Listing


def rank_listing(item: Listing, valuation: dict, today: date) -> dict:
    result = {
        "listing_id": item.id,
        "marketplace": item.marketplace,
        "score_cents": None,
        "net_profit_cents": None,
        "profit_per_day_cents": None,
        "upfront_cents": None,
        "incremental_profit_cents": None,
        "reason": "Insufficient valuation or sale-time evidence.",
    }
    days = valuation["selling_days"]
    if item.availability != "active":
        result["reason"] = "Listing is unavailable or availability is unverified."
        return result
    if valuation["resale_cents"] is None:
        result["reason"] = (
            valuation["reason"] if "reason" in valuation else "Resale evidence unknown."
        )
        return result
    if valuation["confidence"] not in ("medium", "low"):
        result["reason"] = "Insufficient confidence; not rankable."
        return result
    if item.observed_on is None or not 0 <= (today - item.observed_on).days <= 7:
        result["reason"] = "Candidate is stale or observation date is unknown (7-day window)."
        return result
    costs = [
        item.price_cents,
        item.delivery_cents,
        item.selling_delivery_cents,
        item.fees_cents,
        item.repair_cents,
        item.other_cents,
    ]
    if any(cost is None for cost in costs):
        result["reason"] = "Delivery or another applicable cost is unknown; not rankable."
        return result
    total = sum(costs)
    if total > 9_007_199_254_740_991:
        result["reason"] = "Combined costs exceed safe interoperable integer cents."
        return result
    net = valuation["resale_cents"] - total
    upfront = item.price_cents + item.delivery_cents + item.repair_cents + item.other_cents
    result.update(
        net_profit_cents=net,
        upfront_cents=upfront,
        profit_per_day_cents=net // days if days else None,
        incremental_profit_cents=None
        if item.value_uplift_cents is None
        else item.value_uplift_cents - item.repair_cents,
    )
    if days is None:
        result["reason"] = (
            "Full-cost net profit assessed; selling time is unknown. "
            "No profit/day or purchase recommendation is inferred."
        )
        return result
    if valuation.get("category_qualified") is False:
        result["reason"] = valuation["qualification_reason"]
        return result
    if (
        item.work_minutes is None
        or item.work_minutes > 10
        or (item.work_minutes and not item.work_description)
    ):
        result["reason"] = "Profit assessed; work is unknown, undocumented or exceeds ten minutes."
        return result
    sales = (
        sum(
            x["evidence_kind"] == "verified_sale" and x["retained_for_price"]
            for x in valuation["comparables"]
        )
        if "comparables" in valuation
        else valuation["verified_sale_count"]
    )
    asks = valuation["asking_count"]
    support = min(10, valuation.get("dated_sale_count", sales))
    confidence = 60 if valuation["confidence"] == "medium" else 25
    positive_net = max(0, net)
    # These bounded weights rank evidence/capital efficiency, not sale probability.
    score = (
        positive_net
        * confidence
        * support
        * sales
        * 10
        * positive_net
        // (
            100
            * 10
            * max(1, sales + asks)
            * (10 + item.work_minutes)
            * days
            * max(1, positive_net + upfront)
        )
    )
    result.update(
        score_cents=score,
        net_profit_cents=net,
        profit_per_day_cents=net // days,
        upfront_cents=upfront,
        incremental_profit_cents=None
        if item.value_uplift_cents is None
        else item.value_uplift_cents - item.repair_cents,
        reason=(
            f"Full-cost net/day {net // days} cents is separate from ordering score {score}. "
            f"Weights: confidence {confidence}/100; dated-sale support {support}/10; "
            f"retained sales/competition {sales}/{max(1, sales + asks)}; "
            f"work 10/{10 + item.work_minutes}; capital return "
            f"{positive_net}/{max(1, positive_net + upfront)}; {days} conservative days. "
            "Heuristic ordering, not measured sale probability or realised profit; no travel term."
        ),
    )
    return result
