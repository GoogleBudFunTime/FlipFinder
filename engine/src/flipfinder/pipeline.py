import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from pydantic import TypeAdapter

from flipfinder.models import Listing
from flipfinder.ranking import rank_listing
from flipfinder.valuation import value_listing


def publish(database: Path, output: Path, source: Path | None = None) -> dict:
    # Validate the entire import before touching persistent history.
    listings = TypeAdapter(list[Listing]).validate_json(source.read_text()) if source else []
    generated_at = datetime.now(UTC).isoformat()
    database.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(database) as connection:
        connection.execute(
            "CREATE TABLE IF NOT EXISTS listing_history "
            "(observed_at TEXT NOT NULL, marketplace TEXT NOT NULL, "
            "listing_id TEXT NOT NULL, payload TEXT NOT NULL)"
        )
        history = [
            Listing.model_validate_json(row[0])
            for row in connection.execute("SELECT payload FROM listing_history")
        ]
        valuations = [
            value_listing(item, history + listings, datetime.now(UTC).date())
            for item in listings
            if item.evidence_kind == "asking"
        ]
        connection.executemany(
            "INSERT INTO listing_history VALUES (?, ?, ?, ?)",
            [
                (generated_at, item.marketplace, item.id, item.model_dump_json())
                for item in listings
            ],
        )
    publication = {
        "schema_version": 2,
        "currency": "NZD",
        "generated_at": generated_at,
        "last_scan_completed_at": None,
        "source_status": "imported" if source else "not_configured",
        "listings": [item.model_dump(mode="json") for item in listings],
        "valuations": valuations,
        "rankings": sorted(
            [
                rank_listing(item, value, datetime.now(UTC).date())
                for item, value in zip(
                    [x for x in listings if x.evidence_kind == "asking"], valuations, strict=True
                )
            ],
            key=lambda value: (
                value["score_cents"] is None,
                -(value["score_cents"] or 0),
                value["marketplace"],
                value["listing_id"],
            ),
        ),
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(publication, indent=2) + "\n")
    temporary.replace(output)
    return publication
