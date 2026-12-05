import json
from datetime import UTC, date, datetime, timedelta

from flipfinder.models import CollectionResult
from flipfinder.pipeline import publish


def observation(identity, **changes):
    return {
        "id": str(identity),
        "marketplace": "trademe",
        "title": "Functional drill",
        "url": f"https://www.trademe.co.nz/a/listing/{identity}",
        "price_cents": 1000,
        "delivery_cents": 0,
        "selling_delivery_cents": 0,
        "fees_cents": 0,
        "repair_cents": 0,
        "other_cents": 0,
        "work_minutes": 0,
        "availability": "active",
        "model": "D20",
        "category": "tools",
        "condition": "good",
        "functional": True,
        "specialist_repair": False,
        "observed_on": date.today().isoformat(),
        **changes,
    }


def test_shortlist_counts_current_distinct_candidates_and_selects_best_100(tmp_path):
    candidates = [observation(i) for i in range(105)]
    candidates[0]["cross_post_id"] = "shared"
    cross = observation(
        "cross",
        marketplace="facebook",
        url="https://www.facebook.com/marketplace/item/999",
        cross_post_id="shared",
    )
    sales = [
        observation(
            f"sale{i}",
            evidence_kind="verified_sale",
            sold_price_cents=10000,
            sold_on=date.today().isoformat(),
            listed_on=(date.today() - timedelta(days=7)).isoformat(),
        )
        for i in range(3)
    ]
    source = tmp_path / "input.json"
    source.write_text(json.dumps(candidates + [candidates[1], cross] + sales))
    first = publish(tmp_path / "history.sqlite", tmp_path / "out.json", source)
    summary = first["discovery_summary"]
    assert len(first["listings"]) == 105
    assert all(x["evidence_kind"] == "asking" for x in first["listings"])
    assert any(x["evidence_kind"] == "verified_sale" for x in first["valuations"][0]["comparables"])
    assert summary["mode"] == "import"
    assert summary["discovered_links"] is None
    assert summary["verified_observations"] == 107
    assert summary["distinct_candidates"] == summary["fresh_candidates"] == 105
    assert summary["duplicates_removed"] == 2
    assert summary["qualified"] == summary["valued"] == summary["rankable"] == 105
    assert len(summary["shortlist"]) == 100
    assert summary["categories"] == {"tools": 105}
    assert summary["exclusions"] == {"Outside the best 100 supported candidates": 5}
    assert first["last_scan_completed_at"] is None
    second = publish(tmp_path / "history.sqlite", tmp_path / "out.json", source)
    assert second["history_summary"]["previous_observations"] == 110
    assert second["discovery_summary"] == summary


def test_stale_unknown_and_rebuild_never_fill_shortfall_with_retained_history(tmp_path):
    source = tmp_path / "input.json"
    source.write_text(
        json.dumps(
            [
                observation(1, observed_on="2000-01-01"),
                observation(2, availability="unknown"),
                observation(3),
            ]
        )
    )
    result = publish(tmp_path / "history.sqlite", tmp_path / "out.json", source)
    summary = result["discovery_summary"]
    assert summary["fresh_candidates"] == 1
    assert summary["rankable"] == 0
    assert summary["shortlist"] == []
    assert summary["exclusions"]["Missing, expired or future observation date"] == 1
    assert summary["exclusions"]["Unavailable or unknown availability"] == 1
    rebuilt = publish(tmp_path / "history.sqlite", tmp_path / "out.json")
    assert rebuilt["history_summary"]["previous_observations"] == 3
    assert rebuilt["discovery_summary"]["fresh_candidates"] == 0
    assert rebuilt["discovery_summary"]["mode"] == "rebuild"


def test_partial_catalogue_can_supply_independently_verified_fresh_candidates(tmp_path):
    items = [observation(1)] + [
        observation(
            f"sale{i}",
            evidence_kind="verified_sale",
            sold_price_cents=10000,
            sold_on=date.today().isoformat(),
            listed_on=(date.today() - timedelta(days=7)).isoformat(),
        )
        for i in range(3)
    ]
    collection = CollectionResult.model_validate(
        {
            "listings": items,
            "reports": [
                {
                    "marketplace": "trademe",
                    "status": "partial",
                    "count": 4,
                    "attempted_at": datetime.now(UTC).isoformat(),
                    "message": "One seed unsupported",
                    "coverage": [
                        {
                            "category": "tools",
                            "status": "partial",
                            "discovered": 12,
                            "visited": 4,
                            "count": 4,
                            "message": "Unsupported detail",
                        }
                    ],
                },
                {
                    "marketplace": "facebook",
                    "status": "blocked",
                    "count": 0,
                    "attempted_at": datetime.now(UTC).isoformat(),
                    "message": "Login required",
                },
            ],
        }
    )
    result = publish(tmp_path / "history.sqlite", tmp_path / "out.json", collection=collection)
    assert result["discovery_summary"]["mode"] == "live_attempt"
    assert result["discovery_summary"]["discovered_links"] == 12
    assert result["discovery_summary"]["qualified"] == 1
    assert result["discovery_summary"]["rankable"] == 1
    assert result["discovery_summary"]["exclusions"] == {}
    assert result["last_scan_completed_at"] is None
    collection.reports[0].status = "blocked"
    blocked = publish(tmp_path / "blocked.sqlite", tmp_path / "blocked.json", collection=collection)
    assert blocked["discovery_summary"]["rankable"] == 0
    assert blocked["discovery_summary"]["exclusions"] == {"Source access or coverage incomplete": 1}
