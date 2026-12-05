import asyncio
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

from flipfinder.sources import collector
from flipfinder.sources.catalogue import ROOT, Catalogue, catalogue_url


def test_frontier_persists_deduplicates_refreshes_and_confines_urls(tmp_path):
    database = tmp_path / "history.sqlite"
    now = datetime.now(UTC)
    queue = Catalogue(database)
    assert queue.next("page", 0, now) == (ROOT, "marketplace")
    queue.finish(ROOT, "success", "Inspected", now)
    assert queue.add(ROOT + "/computers?page=2", "page", "computers")
    assert queue.add(ROOT + "/computers?page=2", "page", "computers")
    assert (
        catalogue_url(ROOT + "/art/prints/listing/12?rsqid=tracking")
        == ROOT + "/art/prints/listing/12"
    )
    assert catalogue_url(ROOT + "/s/art/k0c1-339?Page=2") == ROOT + "/s/art/k0c1-339?Page=2"
    for url in (
        "https://evil.test/a/marketplace/books",
        ROOT + "/../motors",
        ROOT + "/list",
        ROOT + "/stores",
        ROOT + "/books?page=-1",
        ROOT + "/books?page=2&page=3",
        ROOT + "/books?token=private",
        "https://secret@www.trademe.co.nz/a/marketplace/books",
        "https://www.trademe.co.nz:bad/a/marketplace/books",
    ):
        assert catalogue_url(url) is None
        assert not queue.add(url, "page", "bad")
    assert not queue.add(ROOT + "/books/listing/12", "page", "books")
    queue.close()
    queue = Catalogue(database)
    assert queue.summary()["pages_pending"] == 1
    assert queue.next("page", 1, now)[0].endswith("?page=2")
    assert queue.next("page", 0, now + timedelta(days=8))[0] == ROOT
    queue.close()


def test_catalogue_resumes_pagination_and_stops_on_denial(monkeypatch, tmp_path):
    page = MagicMock()
    page.locator.return_value.first.wait_for = AsyncMock()
    calls = []

    async def navigate(page, url):
        calls.append(url)
        page.url = url
        return ""

    async def links(script):
        if "nodes.map(a=>a.href)" in script:
            return [ROOT + "/computers?page=2"] if page.url == ROOT + "/computers" else []
        urls = {
            ROOT: [ROOT + "/computers", ROOT + "/art", "https://evil.test/"],
            ROOT + "/computers": [ROOT + "/computers/laptops/listing/1"],
            ROOT + "/art": [ROOT + "/art/prints/listing/2"],
        }.get(page.url, [])
        return [{"url": url, "label": url} for url in urls]

    page.locator.return_value.evaluate_all = links
    monkeypatch.setattr(collector, "navigate", navigate)
    monkeypatch.setattr(collector, "CATALOGUE_PAGE_BUDGET", 2)
    monkeypatch.setattr(collector, "CATALOGUE_DETAIL_BUDGET", 0)
    database = tmp_path / "history.sqlite"
    _, _, summary = asyncio.run(collector.collect_catalogue(page, database))
    assert calls == [ROOT, ROOT + "/computers"]
    assert summary["pages_pending"] == 2 and summary["details_pending"] == 1
    calls.clear()
    asyncio.run(collector.collect_catalogue(page, database))
    assert calls == [ROOT + "/art", ROOT + "/computers?page=2"]
    blocked = AsyncMock(side_effect=collector.AccessBlocked("Denied"))
    monkeypatch.setattr(collector, "navigate", blocked)
    _, coverage, summary = asyncio.run(
        collector.collect_catalogue(page, tmp_path / "blocked.sqlite")
    )
    assert blocked.await_count == 1 and coverage[0].status == "blocked"
    assert summary["pages_failed"] == 1
