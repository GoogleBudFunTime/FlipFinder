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
            "History lookup/download failed. Restore an unexpired engine-history artifact; "
            "refusing to reset history."
        ) from error


def restore_history(directory: Path, run_id: str | None = None) -> int:
    destination = directory / "history.sqlite"
    if destination.exists():
        raise RuntimeError("History already exists; refusing to overwrite it.")
    if run_id and not re.fullmatch(r"[1-9][0-9]*", run_id):
        raise ValueError("Recovery run ID must be a positive integer")
    if not run_id:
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
                "1",
                "--json",
                "databaseId",
            )
        )
        if not runs:
            print("First Pages publication: no previous successful history exists.")
            return 0
        run_id = str(runs[0]["databaseId"])
    run = json.loads(github("run", "view", run_id, "--json", "workflowName,headBranch,conclusion"))
    if run != {
        "workflowName": "Daily discovery and Pages",
        "headBranch": "main",
        "conclusion": "success",
    }:
        raise ValueError("Recovery requires a successful main Pages workflow run")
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
