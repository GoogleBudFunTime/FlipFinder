import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from pydantic import TypeAdapter

from flipfinder.deduplication import group_listings
from flipfinder.discovery_summary import discovery_summary
from flipfinder.models import CollectionResult, Listing
from flipfinder.ranking import rank_listing
from flipfinder.valuation import value_listing


def publish(
    database: Path,
    output: Path,
    source: Path | None = None,
    *,
    collection: CollectionResult | None = None,
) -> dict:
    # Validate the entire import before touching persistent history.
    if source and collection:
        raise ValueError("Choose collection or import, not both")
    if collection and (
        {report.marketplace for report in collection.reports} != {"facebook", "trademe"}
        or len(collection.reports) != 2
        or any(
            report.count
            != sum(item.marketplace == report.marketplace for item in collection.listings)
            for report in collection.reports
        )
    ):
        raise ValueError("Both source outcomes and exact collected counts must be reported")
    observations = (
        collection.listings
        if collection
        else TypeAdapter(list[Listing]).validate_json(source.read_text())
        if source
        else []
    )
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
            for row in connection.execute(
                "SELECT payload FROM listing_history ORDER BY observed_at"
            )
        ]
        connection.execute(
            "CREATE TABLE IF NOT EXISTS collection_state "
            "(marketplace TEXT PRIMARY KEY, payload TEXT NOT NULL)"
        )
        previous = {
            market: json.loads(payload)
            for market, payload in connection.execute(
                "SELECT marketplace,payload FROM collection_state"
            )
        }
        reports = []
        retained = []
        last_completed = None
        if collection:
            last_completed = previous.get("__scan__", {}).get("last_scan_completed_at")
            for report in collection.reports:
                if report.status != "success":
                    report = report.model_copy(
                        update={
                            "last_success_at": previous.get(report.marketplace, {}).get(
                                "last_success_at"
                            )
                        }
                    )
                    retained.extend(
                        item for item in history if item.marketplace == report.marketplace
                    )
                reports.append(report.model_dump(mode="json"))
            connection.executemany(
                "INSERT OR REPLACE INTO collection_state VALUES (?,?)",
                [(r["marketplace"], json.dumps(r)) for r in reports],
            )
            if all(r["status"] == "success" for r in reports):
                last_completed = generated_at
                connection.execute(
                    "INSERT OR REPLACE INTO collection_state VALUES (?,?)",
                    ("__scan__", json.dumps({"last_scan_completed_at": last_completed})),
                )
        groups = [
            (item, urls)
            for item, urls in group_listings(retained + observations)
            if item.evidence_kind == "verified_sale" or item.availability != "unavailable"
        ]
        listings = [item for item, _ in groups]
        valuations = [
            value_listing(item, history + observations, datetime.now(UTC).date())
            for item in listings
            if item.evidence_kind == "asking"
        ]
        connection.executemany(
            "INSERT INTO listing_history VALUES (?, ?, ?, ?)",
            [
                (generated_at, item.marketplace, item.id, item.model_dump_json())
                for item in observations
            ],
        )
        history_count = connection.execute("SELECT count(*) FROM listing_history").fetchone()[0]
    publication = {
        "schema_version": 2,
        "currency": "NZD",
        "generated_at": generated_at,
        "last_scan_completed_at": last_completed,
        "source_status": (
            "collected" if all(r["status"] == "success" for r in reports) else "partial"
        )
        if collection
        else "imported"
        if source
        else "not_configured",
        "source_reports": reports,
        "history_summary": {
            "previous_observations": len(history),
            "total_observations": history_count,
        },
        "source_health": {
            market: next(r["status"] for r in reports if r["marketplace"] == market)
            if collection
            else "imported"
            if any(x.marketplace == market for x in observations)
            else "not_imported"
            for market in ["facebook", "trademe"]
        },
        "listings": [
            {**item.model_dump(mode="json"), "aliases": urls}
            for item, urls in groups
            if item.evidence_kind == "asking"
        ],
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
    publication["discovery_summary"] = discovery_summary(
        publication, observations, datetime.now(UTC).date()
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(publication, indent=2) + "\n")
    temporary.replace(output)
    return publication


def verify_pages(directory: Path) -> None:
    for path in directory.rglob("*"):
        if path.is_symlink():
            raise ValueError("Symlink in Pages assets; refusing deployment")
        if path.is_dir():
            continue
        relative = path.relative_to(directory)
        if not (
            relative.as_posix() in ("index.html", "favicon.svg", "data/opportunities.json")
            or relative.parts[0] == "assets"
            and path.suffix in (".js", ".css", ".woff2", ".svg")
        ):
            raise ValueError(f"Unexpected Pages asset: {relative}; refusing deployment")
    dataset = json.loads((directory / "data/opportunities.json").read_text())
    if set(dataset) - {
        "schema_version",
        "currency",
        "generated_at",
        "last_scan_completed_at",
        "source_status",
        "source_reports",
        "source_health",
        "history_summary",
        "discovery_summary",
        "listings",
        "valuations",
        "rankings",
    }:
        raise ValueError("Unexpected public data fields; refusing deployment")
    for listing in dataset["listings"]:
        Listing.model_validate({key: value for key, value in listing.items() if key != "aliases"})
