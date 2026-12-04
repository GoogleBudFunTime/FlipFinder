"""Load public JSON from a verified fetch, independently of site builds."""

import argparse
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

from flipfinder.history import github, latest_fetch_run
from flipfinder.pipeline import verify_pages


def restore_dataset(destination: Path, run_id: str | None = None) -> None:
    run_id = run_id or latest_fetch_run()
    if not run_id or not re.fullmatch(r"[1-9][0-9]*", run_id):
        raise ValueError(
            "No valid fetch run selected. Complete Fetch data before publishing the site."
        )
    run = json.loads(github("run", "view", run_id, "--json", "workflowName,headBranch,conclusion"))
    if run != {"workflowName": "Fetch data", "headBranch": "main", "conclusion": "success"}:
        raise ValueError("Site publication requires a successful main Fetch data run.")
    with TemporaryDirectory() as temporary:
        root = Path(temporary)
        data = root / "data"
        data.mkdir()
        github("run", "download", run_id, "--name", "discovery-data", "--dir", str(data))
        verify_pages(root)
        destination.parent.mkdir(parents=True, exist_ok=True)
        pending = destination.with_suffix(".tmp")
        pending.write_bytes((data / "opportunities.json").read_bytes())
        pending.replace(destination)
    print(f"Using validated public dataset from Fetch data run {run_id}.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output", type=Path, default=Path("frontend/public/data/opportunities.json")
    )
    parser.add_argument("--run-id")
    arguments = parser.parse_args()
    restore_dataset(arguments.output, arguments.run_id or None)


if __name__ == "__main__":
    main()
