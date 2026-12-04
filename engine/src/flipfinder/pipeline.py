import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from pydantic import TypeAdapter

from flipfinder.models import Listing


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
        connection.executemany(
            "INSERT INTO listing_history VALUES (?, ?, ?, ?)",
            [
                (generated_at, item.marketplace, item.id, item.model_dump_json())
                for item in listings
            ],
        )
    publication = {
        "schema_version": 1,
        "currency": "NZD",
        "generated_at": generated_at,
        "last_scan_completed_at": None,
        "source_status": "imported" if source else "not_configured",
        "listings": [item.model_dump() for item in listings],
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(publication, indent=2) + "\n")
    temporary.replace(output)
    return publication
