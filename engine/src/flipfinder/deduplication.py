from datetime import date

from flipfinder.models import Listing


def group_listings(observations: list[Listing]) -> list[tuple[Listing, list[str]]]:
    latest: dict[tuple[str, str], Listing] = {}
    for item in observations:
        key = (item.marketplace, item.id)
        if key not in latest or (item.observed_on or date.min) >= (
            latest[key].observed_on or date.min
        ):
            latest[key] = item
    groups: dict[tuple, list[Listing]] = {}
    for item in latest.values():
        # Cross-post identity must be supplied by evidence, never guessed from titles.
        key = (
            (
                "cross",
                item.cross_post_id,
                (item.model or "").strip().casefold(),
                item.condition,
                tuple(sorted(item.specifications.items())),
            )
            if item.cross_post_id
            else (item.marketplace, item.id)
        )
        groups.setdefault(key, []).append(item)
    return [
        (
            max(
                items, key=lambda x: (x.observed_on or date.min, x.price_cents, x.marketplace, x.id)
            ),
            sorted({x.url for x in items}),
        )
        for items in groups.values()
    ]
