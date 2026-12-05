import argparse
import asyncio
import os
from pathlib import Path

from flipfinder.pipeline import publish, verify_pages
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
    mode.add_argument(
        "--verify-pages", type=Path, help="Reject private or unexpected deployment files"
    )
    args = parser.parse_args()
    if args.verify_pages:
        verify_pages(args.verify_pages)
        print("Pages contains only public assets and validated marketplace observations.")
        return
    result = publish(
        args.database,
        args.output,
        args.input,
        collection=asyncio.run(collect(args.database)) if args.collect else None,
    )
    print(f"Published {len(result['listings'])} listings; status={result['source_status']}")
    for report in result["source_reports"]:
        line = (
            f"{report['marketplace']}: {report['status']}; "
            f"{report['count']} verified listings. {report['message']}"
        )
        print(line)
        for coverage in report.get("coverage", []):
            print(
                f"  {coverage['category']}: {coverage['status']}; "
                f"{coverage['visited']} visited, {coverage['count']} verified. "
                f"{coverage['message']}"
            )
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
                + "\n\n### Category coverage\n\n"
                + "\n".join(
                    f"- {r['marketplace']} / {c['category']}: **{c['status']}**; "
                    f"{c['visited']} visited, {c['count']} verified. {c['message']}"
                    for r in result["source_reports"]
                    for c in r.get("coverage", [])
                )
                + "\n\nOnly complete successful collection of both configured sources "
                "advances the overall scan timestamp.\n"
            )


if __name__ == "__main__":
    main()
