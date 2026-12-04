"""Restore verified public history; never silently reset a lost artifact."""

import argparse
import json
import re
import sqlite3
import subprocess
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from flipfinder.models import Listing, SourceReport


def github(*arguments: str):
    try:
        return subprocess.run(["gh", *arguments], check=True, capture_output=True, text=True).stdout
    except subprocess.CalledProcessError as error:
        raise RuntimeError(
            "Workflow artifact lookup/download failed. Restore an unexpired artifact; "
            "refusing to reset history or publish fallback data."
        ) from error


def latest_fetch_run() -> str | None:
    runs = json.loads(
        github(
            "run",
            "list",
            "--workflow",
            "fetch.yml",
            "--branch",
            "main",
            "--status",
            "success",
            "--limit",
            "1",
            "--json",
            "databaseId",
        )
    )
    return str(runs[0]["databaseId"]) if runs else None


def restore_history(directory: Path, run_id: str | None = None) -> int:
    destination = directory / "history.sqlite"
    if destination.exists():
        raise RuntimeError("History already exists; refusing to overwrite it.")
    if run_id and not re.fullmatch(r"[1-9][0-9]*", run_id):
        raise ValueError("Recovery run ID must be a positive integer")
    if not run_id:
        run_id = latest_fetch_run()
    if not run_id:
        # The first separate fetch inherits the old combined workflow's database.
        runs = json.loads(
            github(
                "run",
                "list",
                "--workflow",
                "pages.yml",
                "--branch",
                "main",
                "--status",
                "success",
                "--limit",
                "100",
                "--json",
                "databaseId,workflowName",
            )
        )
        legacy = [run for run in runs if run["workflowName"] == "Daily discovery and Pages"]
        if not legacy and len(runs) == 100:
            raise RuntimeError("Legacy history lookup is incomplete; supply a recovery run ID.")
        if not legacy:
            print("First collection: no previous successful history exists.")
            return 0
        run_id = str(legacy[0]["databaseId"])
    run = json.loads(github("run", "view", run_id, "--json", "workflowName,headBranch,conclusion"))
    if (
        run.get("workflowName") not in ("Fetch data", "Daily discovery and Pages")
        or run.get("headBranch") != "main"
        or run.get("conclusion") != "success"
    ):
        raise ValueError("Recovery requires a successful main fetch or legacy collection run")
    with TemporaryDirectory(dir=directory.parent) as temporary:
        github("run", "download", run_id, "--name", "engine-history", "--dir", temporary)
        candidate = Path(temporary) / "history.sqlite"
        if candidate.is_symlink() or not candidate.is_file() or candidate.stat().st_size == 0:
            raise RuntimeError("Expected history artifact is missing; refusing a new database.")
        try:
            with sqlite3.connect(f"file:{candidate}?mode=ro", uri=True) as connection:
                if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("History failed integrity verification")
                rows = connection.execute("SELECT payload FROM listing_history").fetchall()
                for (payload,) in rows:
                    Listing.model_validate_json(payload)
                if connection.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name='collection_state'"
                ).fetchone():
                    for market, payload in connection.execute(
                        "SELECT marketplace,payload FROM collection_state"
                    ):
                        if market == "__scan__":
                            scan = json.loads(payload)
                            if (
                                set(scan) != {"last_scan_completed_at"}
                                or datetime.fromisoformat(
                                    scan["last_scan_completed_at"]
                                ).utcoffset()
                                is None
                            ):
                                raise ValueError("Invalid complete-scan history")
                        elif SourceReport.model_validate_json(payload).marketplace != market:
                            raise ValueError("Mismatched source history")
        except (sqlite3.DatabaseError, ValueError, TypeError, KeyError):
            raise RuntimeError(
                "History is corrupt or incompatible; refusing a new database."
            ) from None
        directory.mkdir(parents=True, exist_ok=True)
        candidate.replace(destination)
    print(f"Restored {len(rows)} public observations from successful run {run_id}.")
    return len(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=Path("data"))
    parser.add_argument("--run-id", default=None)
    arguments = parser.parse_args()
    restore_history(arguments.directory, arguments.run_id or None)


if __name__ == "__main__":
    main()
