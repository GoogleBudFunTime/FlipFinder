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
    if valuation.get("category_qualified") is False:
        result["reason"] = valuation["qualification_reason"]
        return result
    if valuation["resale_cents"] is None or days is None:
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
    if (
        item.work_minutes is None
        or item.work_minutes > 10
        or (item.work_minutes and not item.work_description)
    ):
        result["reason"] = "Work is unknown, undocumented or exceeds ten minutes."
        return result
    total = sum(costs)
    if total > 9_007_199_254_740_991:
        result["reason"] = "Combined costs exceed safe interoperable integer cents."
        return result
    net = valuation["resale_cents"] - total
    sales, asks = valuation["verified_sale_count"], valuation["asking_count"]
    confidence = 60 if valuation["confidence"] == "medium" else 25
    # Evidence mix is a conservative weight, not a measured sale probability.
    score = (
        max(0, net)
        * confidence
        * sales
        * 10
        // (100 * max(1, sales + asks) * (10 + item.work_minutes) * days)
    )
    result.update(
        score_cents=score,
        net_profit_cents=net,
        profit_per_day_cents=net // days,
        upfront_cents=item.price_cents + item.delivery_cents + item.repair_cents + item.other_cents,
        incremental_profit_cents=None
        if item.value_uplift_cents is None
        else item.value_uplift_cents - item.repair_cents,
        reason=(
            f"Full costs; {days} conservative days; {sales} recorded sales / {asks} asks. "
            "Confidence, evidence saturation and effort penalties applied; not a sale guarantee."
        ),
    )
    return result
