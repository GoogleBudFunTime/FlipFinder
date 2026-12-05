import re
from datetime import date

from flipfinder.deduplication import group_listings
from flipfinder.models import Listing

EXCLUDED_CATEGORIES = {"art", "decor", "home_decor", "luxury", "collectibles", "speculative"}
UNSUITABLE = re.compile(
    r"\b(?:non[- ]?functional|not working|for parts|spares or repair|specialist repair|"
    r"authentication required|limited edition collectible|investment piece|antique|fine art)\b",
    re.I,
)


def median(values: list[int]) -> int:
    ordered = sorted(values)
    middle = len(ordered) // 2
    return ordered[middle] if len(ordered) % 2 else (ordered[middle - 1] + ordered[middle]) // 2


def eligible(item: Listing) -> bool:
    return bool(
        item.model
        and item.condition in {"new", "good", "fair"}
        and item.category
        and item.category.casefold() not in EXCLUDED_CATEGORIES
        and not UNSUITABLE.search(f"{item.title} {item.description or ''}")
        and item.functional is True
        and item.specialist_repair is False
    )


def value_listing(item: Listing, observations: list[Listing], today: date) -> dict:
    result = {
        "listing_id": item.id,
        "marketplace": item.marketplace,
        "resale_cents": None,
        "verified_sale_count": 0,
        "asking_count": 0,
        "outliers_removed": 0,
        "confidence": "insufficient",
        "reason": "Unknown functionality, excluded category, repair or identity.",
        "evidence_as_of": None,
        "selling_days": None,
        "category_qualified": False,
        "qualification_reason": "Unknown identity/functionality or unsuitable goods/repair.",
        "comparables": [],
        "source_counts": {
            source: {"verified_sales": 0, "asking_prices": 0} for source in ("facebook", "trademe")
        },
        "active_competitors": 0,
        "dated_sale_count": 0,
        "time_basis": "unknown",
        "time_reason": (
            "Unknown: no eligible exact-identity dated sale evidence. "
            "Asking prices and listing age do not establish sale duration."
        ),
    }
    if not eligible(item):
        return result
    result["qualification_reason"] = "Insufficient fresh exact-model comparable evidence."
    matched = {}
    for other, _ in group_listings(observations):
        if (
            (other.marketplace, other.id) == (item.marketplace, item.id)
            or (item.cross_post_id is not None and item.cross_post_id == other.cross_post_id)
            or not eligible(other)
            or other.model.strip().casefold() != item.model.strip().casefold()
            or other.condition != item.condition
            or other.category != item.category
            or other.specifications != item.specifications
            or other.observed_on is None
            or (other.evidence_kind == "asking" and other.availability != "active")
            or not 0 <= (today - other.observed_on).days <= 30
        ):
            continue
        if other.evidence_kind == "verified_sale" and (
            other.sold_price_cents is None
            or other.sold_on is None
            or not 0 <= (today - other.sold_on).days <= 30
        ):
            continue
        key = (other.marketplace, other.id)
        if key not in matched or other.observed_on > matched[key].observed_on:
            matched[key] = other
    sales = [
        x.sold_price_cents
        for x in matched.values()
        if x.evidence_kind == "verified_sale" and x.sold_price_cents
    ]
    asks = [
        x.price_cents for x in matched.values() if x.evidence_kind == "asking" and x.price_cents
    ]
    result["verified_sale_count"] = len(sales)
    result["asking_count"] = len(asks)
    result["active_competitors"] = len(asks)
    for source in result["source_counts"]:
        result["source_counts"][source] = {
            "verified_sales": sum(
                x.marketplace == source
                and x.evidence_kind == "verified_sale"
                and bool(x.sold_price_cents)
                for x in matched.values()
            ),
            "asking_prices": sum(
                x.marketplace == source and x.evidence_kind == "asking" and bool(x.price_cents)
                for x in matched.values()
            ),
        }
    values = sales if len(sales) >= 3 else asks
    minimum = 3 if len(sales) >= 3 else 5
    centre = median(values) if values else 0
    retained = [value for value in values if centre <= value * 2 and value * 2 <= centre * 3]
    result["outliers_removed"] = len(values) - len(retained)
    verified = len(sales) >= 3
    price_evidence = [
        x
        for x in matched.values()
        if (x.evidence_kind == "verified_sale") == verified
        and (x.sold_price_cents if verified else x.price_cents) in retained
    ]
    dated_evidence = [
        x
        for x in price_evidence
        if verified and x.listed_on and x.sold_on and x.listed_on <= x.sold_on
    ]
    durations = (
        sorted(max(1, (x.sold_on - x.listed_on).days) for x in dated_evidence) if verified else []
    )
    if len(durations) >= 3:
        result["selling_days"] = durations[(len(durations) * 3 - 1) // 4]
        result["time_basis"] = "verified_sale_durations"
    result["dated_sale_count"] = len(durations)
    result["time_reason"] = (
        (
            f"75th-percentile duration from {len(durations)} retained dated verified sales; "
            "same-day minimum one day."
            if result["selling_days"] is not None
            else f"Unknown: need three retained dated verified sales; {len(durations)} available."
        )
        + f" {len(asks)} active asking competitors in this bounded exact-match sample; "
        "not a market-wide popularity, saturation or sale-probability measurement. "
        "Active listing age/disappearance is not a verified sale."
    )
    result["comparables"] = [
        {
            "listing_id": x.id,
            "marketplace": x.marketplace,
            "url": x.url,
            "evidence_kind": x.evidence_kind,
            "price_cents": x.sold_price_cents
            if x.evidence_kind == "verified_sale"
            else x.price_cents,
            "observed_on": x.observed_on.isoformat(),
            "listed_on": x.listed_on.isoformat() if x.listed_on else None,
            "sold_on": x.sold_on.isoformat() if x.sold_on else None,
            "retained_for_price": x in price_evidence,
            "supports_duration": x in dated_evidence,
        }
        for x in sorted(matched.values(), key=lambda x: (x.marketplace, x.id))
    ]
    if not values:
        result["reason"] = "No fresh exact-model/specification/condition comparables."
        return result
    if len(retained) < minimum:
        result["reason"] = f"Too few comparables after outlier filtering (need {minimum})."
        return result
    basis = "verified sales less 10%" if verified else "asking prices less 20%; not verified sales"
    result.update(
        resale_cents=median(retained) * (90 if verified else 80) // 100,
        confidence="medium" if verified else "low",
        reason=f"{len(retained)} {basis}; exact identity and condition, 30-day evidence window.",
        evidence_as_of=max(x.observed_on for x in price_evidence).isoformat(),
    )
    # A category name cannot establish demand or cheap, quick turnover.
    result["category_qualified"] = bool(
        result["selling_days"] is not None
        and result["selling_days"] <= 30
        and max(item.price_cents, result["resale_cents"]) <= 50000
        and item.work_minutes is not None
        and item.work_minutes <= 10
        and (not item.work_minutes or item.work_description)
    )
    result["qualification_reason"] = (
        "Qualified: exact-model resale evidence, dated demand within 30 days, "
        "purchase/resale at most $NZ500 and at most ten documented work minutes."
        if result["category_qualified"]
        else "Not qualified: require dated sale-time evidence within 30 days, purchase/resale "
        "at most $NZ500 and at most ten documented work minutes."
    )
    return result
