from collections import Counter
from datetime import date

from flipfinder.deduplication import group_listings
from flipfinder.models import Listing


def discovery_summary(publication: dict, observations: list[Listing], today: date) -> dict:
    """Account for this attempt only; retained history is not a daily discovery."""
    candidates = [
        item for item, _ in group_listings(observations) if item.evidence_kind == "asking"
    ]
    values = {(x["marketplace"], x["listing_id"]): x for x in publication["valuations"]}
    ranks = {(x["marketplace"], x["listing_id"]): x for x in publication["rankings"]}
    exclusions: Counter[str] = Counter()
    categories: Counter[str] = Counter()
    fresh = valued = qualified = 0
    eligible = []
    for item in candidates:
        if item.availability != "active":
            exclusions["Unavailable or unknown availability"] += 1
            continue
        if item.observed_on is None or not 0 <= (today - item.observed_on).days <= 7:
            exclusions["Missing, expired or future observation date"] += 1
            continue
        fresh += 1
        categories[item.category or "unknown"] += 1
        key = (item.marketplace, item.id)
        value = values.get(key, {})
        rank = ranks.get(key, {})
        valued += value.get("resale_cents") is not None
        qualified += value.get("category_qualified") is True
        if publication["source_health"][item.marketplace] not in {"success", "partial", "imported"}:
            exclusions["Source access or coverage incomplete"] += 1
        elif not rank.get("score_cents") or rank["score_cents"] <= 0:
            exclusions[
                rank.get("reason", "No supported ranking")
                if rank.get("net_profit_cents") is None or rank["net_profit_cents"] > 0
                else "Non-positive expected full-cost profit"
            ] += 1
        else:
            eligible.append(rank)
    eligible.sort(key=lambda x: (-x["score_cents"], x["marketplace"], x["listing_id"]))
    if len(eligible) > 100:
        exclusions["Outside the best 100 supported candidates"] = len(eligible) - 100
    reports = publication["source_reports"]
    verified = sum(x.evidence_kind == "asking" for x in observations)
    return {
        "mode": "live_attempt"
        if reports
        else "import"
        if publication["source_status"] == "imported"
        else "rebuild",
        "as_of": today.isoformat(),
        "discovered_links": sum(c["discovered"] for r in reports for c in r["coverage"])
        if reports
        else None,
        "verified_observations": verified,
        "distinct_candidates": len(candidates),
        "duplicates_removed": verified - len(candidates),
        "fresh_candidates": fresh,
        "valued": valued,
        "qualified": qualified,
        "rankable": len(eligible),
        "shortlist": [
            {"marketplace": x["marketplace"], "listing_id": x["listing_id"]} for x in eligible[:100]
        ],
        "categories": dict(sorted(categories.items())),
        "exclusions": dict(sorted(exclusions.items())),
    }
