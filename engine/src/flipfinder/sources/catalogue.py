"""Persistent public-page frontier; contains no browser or personal profile state."""

import re
import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse

ROOT = "https://www.trademe.co.nz/a/marketplace"
NAVIGATION = {
    "stores",
    "deals",
    "list",
    "popular-products",
    "s",
    "search",
    "motors",
    "property",
    "jobs",
    "services",
}


def catalogue_url(value: str) -> str | None:
    url = urlparse(value)
    if (
        url.scheme != "https"
        or url.hostname not in {"trademe.co.nz", "www.trademe.co.nz"}
        or url.username
        or url.password
        or url.netloc
        not in {"trademe.co.nz", "www.trademe.co.nz", "www.trademe.co.nz:443", "trademe.co.nz:443"}
        or not re.fullmatch(r"/a/marketplace(?:/[a-z0-9-]+)*/*", url.path)
    ):
        return None
    parts = url.path.rstrip("/").split("/")[3:]
    category_search = bool(
        re.fullmatch(r"/a/marketplace/s/[a-z0-9-]+/k0c[1-9][0-9]*(?:-[0-9]+)*", url.path)
    )
    if any(part in NAVIGATION for part in parts) and not category_search:
        return None
    raw_query = parse_qs(url.query, keep_blank_values=True)
    query = {key.lower(): values for key, values in raw_query.items()}
    if len(query) != len(raw_query):
        return None
    if re.search(r"/listing/[0-9]+$", url.path):
        query = {}
    if query and (set(query) != {"page"} or len(query["page"]) != 1):
        return None
    if query and not re.fullmatch(r"[1-9][0-9]*", query["page"][0]):
        return None
    return (
        "https://www.trademe.co.nz"
        + url.path.rstrip("/")
        + (
            "?" + urlencode({"Page" if category_search else "page": query["page"][0]})
            if query
            else ""
        )
    )


class Catalogue:
    def __init__(self, database: Path):
        database.parent.mkdir(parents=True, exist_ok=True)
        self.connection = sqlite3.connect(database)
        self.connection.execute(
            "CREATE TABLE IF NOT EXISTS catalogue_tasks ("
            "url TEXT PRIMARY KEY,kind TEXT NOT NULL,category TEXT NOT NULL,"
            "status TEXT NOT NULL DEFAULT 'pending',attempted_at TEXT,"
            "message TEXT NOT NULL DEFAULT '')"
        )
        self.add(ROOT, "page", "marketplace")

    def add(self, url: str, kind: str, category: str) -> bool:
        canonical = catalogue_url(url)
        if canonical is None or kind not in {"page", "detail"}:
            return False
        detail = bool(re.search(r"/listing/[0-9]+$", urlparse(canonical).path))
        if detail != (kind == "detail") or ("/listing/" in canonical and not detail):
            return False
        with self.connection:
            self.connection.execute(
                "INSERT OR IGNORE INTO catalogue_tasks(url,kind,category) VALUES(?,?,?)",
                (canonical, kind, category),
            )
        return True

    def next(self, kind: str, slot: int, now: datetime) -> tuple[str, str] | None:
        cutoff = (now - timedelta(days=7)).isoformat()
        # Every fourth slot prefers refreshes, leaving room for previously unseen pages.
        prefer_new = 1 if slot % 4 == 0 else 0
        return self.connection.execute(
            "SELECT url,category FROM catalogue_tasks WHERE kind=? "
            "AND (attempted_at IS NULL OR attempted_at <= ?) "
            "ORDER BY CASE WHEN attempted_at IS NULL THEN ? ELSE ? END,attempted_at,rowid LIMIT 1",
            (kind, cutoff, prefer_new, 1 - prefer_new),
        ).fetchone()

    def finish(self, url: str, status: str, message: str, now: datetime) -> None:
        with self.connection:
            self.connection.execute(
                "UPDATE catalogue_tasks SET status=?,attempted_at=?,message=? WHERE url=?",
                (status, now.isoformat(), message, url),
            )

    def summary(self) -> dict:
        rows = self.connection.execute(
            "SELECT kind,status,count(*) FROM catalogue_tasks GROUP BY kind,status"
        ).fetchall()
        counts = {(kind, status): count for kind, status, count in rows}
        return {
            "as_of": datetime.now(UTC).isoformat(),
            "categories_discovered": self.connection.execute(
                "SELECT count(DISTINCT category) FROM catalogue_tasks WHERE kind='page'"
            ).fetchone()[0],
            **{
                f"{label}_{state}": sum(
                    count
                    for (task_kind, status), count in counts.items()
                    if task_kind == kind and status in statuses
                )
                for label, kind in (("pages", "page"), ("details", "detail"))
                for state, statuses in (
                    ("visited", {"success"}),
                    ("pending", {"pending"}),
                    ("failed", {"error", "blocked"}),
                )
            },
        }

    def close(self) -> None:
        self.connection.close()
