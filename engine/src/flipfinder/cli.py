import argparse
import asyncio
import os
from pathlib import Path

from flipfinder.pipeline import publish
from flipfinder.sources.collector import collect


def main() -> None:
    parser = argparse.ArgumentParser(description="Publish validated public discovery data")
    parser.add_argument("--database", type=Path, default=Path("data/history.sqlite"))
    parser.add_argument(
        "--output", type=Path, default=Path("frontend/public/data/opportunities.json")
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--input", type=Path, help="JSON array of authorised listing observations")
    mode.add_argument(
        "--collect",
        action="store_true",
        help="Bounded public NZ marketplace fetch; stop on login, denial or challenge",
    )
    args = parser.parse_args()
    result = publish(
        args.database,
        args.output,
        args.input,
        collection=asyncio.run(collect()) if args.collect else None,
    )
    print(f"Published {len(result['listings'])} listings; status={result['source_status']}")
    for report in result["source_reports"]:
        line = (
            f"{report['marketplace']}: {report['status']}; "
            f"{report['count']} verified listings. {report['message']}"
        )
        print(line)
        if report["status"] != "success" and os.environ.get("GITHUB_ACTIONS") == "true":
            print(f"::warning title=Marketplace collection::{line}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(
                "## Public marketplace collection\n\n"
                + "\n".join(
                    f"- **{r['marketplace']}**: {r['status']}; "
                    f"{r['count']} listings. {r['message']}"
                    for r in result["source_reports"]
                )
                + "\n\nOnly complete successful collection of both configured sources "
                "advances the overall scan timestamp.\n"
            )


if __name__ == "__main__":
    main()
