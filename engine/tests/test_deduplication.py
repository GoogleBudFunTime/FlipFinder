import json
from datetime import date

from flipfinder.deduplication import group_listings
from flipfinder.models import Listing
from flipfinder.pipeline import publish
from flipfinder.ranking import rank_listing


def item(identity="a", **changes):
    return Listing.model_validate(
        dict(
            id=identity,
            marketplace="trademe",
            title="Similar camera",
            url=f"https://www.trademe.co.nz/a/listing/{identity}",
            price_cents=1000,
            observed_on=date(2026, 12, 4),
        )
        | changes
    )


def test_source_revisions_cross_posts_and_similar_distinct_items():
    first = item(cross_post_id="confirmed-physical-item")
    cross = item(
        "b",
        marketplace="facebook",
        url="https://www.facebook.com/marketplace/item/b",
        cross_post_id="confirmed-physical-item",
    )
    latest = item(price_cents=1200, cross_post_id=first.cross_post_id)
    groups = group_listings([first, cross, latest, item("distinct")])
    assert len(groups) == 2
    assert groups[0][0].price_cents == 1200
    assert len(groups[0][1]) == 2
    assert (
        len(
            group_listings(
                [first, cross.model_copy(update={"specifications": {"lens": "different"}})]
            )
        )
        == 2
    )


def test_publication_removes_unavailable_but_preserves_partial_source_status(tmp_path):
    source = tmp_path / "input.json"
    source.write_text(json.dumps([item(availability="unavailable").model_dump(mode="json")]))
    result = publish(tmp_path / "history.sqlite", tmp_path / "public.json", source)
    assert result["listings"] == []
    assert result["source_health"] == {"facebook": "not_imported", "trademe": "imported"}
    assert result["last_scan_completed_at"] is None


def test_unavailability_supersedes_old_active_record():
    first = item(availability="active", observed_on=date(2026, 12, 3))
    unavailable = item(availability="unavailable")
    chosen = group_listings([unavailable, first])[0][0]
    assert chosen.availability == "unavailable"
    for state in ["unknown", "unavailable"]:
        assert (
            rank_listing(
                chosen.model_copy(update={"availability": state}),
                {"selling_days": 1, "resale_cents": 5000},
                date(2026, 12, 4),
            )["score_cents"]
            is None
        )
