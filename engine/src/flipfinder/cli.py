import argparse
from pathlib import Path

from flipfinder.pipeline import publish


def main() -> None:
    parser = argparse.ArgumentParser(description="Publish validated public discovery data")
    parser.add_argument("--database", type=Path, default=Path("data/history.sqlite"))
    parser.add_argument(
        "--output", type=Path, default=Path("frontend/public/data/opportunities.json")
    )
    parser.add_argument("--input", type=Path, help="JSON array of authorised listing observations")
    args = parser.parse_args()
    result = publish(args.database, args.output, args.input)
    print(f"Published {len(result['listings'])} listings; status={result['source_status']}")


if __name__ == "__main__":
    main()
