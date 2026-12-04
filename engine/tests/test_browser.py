import asyncio
from unittest.mock import AsyncMock, Mock

import pytest
from flipfinder.sources.browser import open_listing


def test_browser_stops_on_access_denial():
    page = Mock()
    page.goto = AsyncMock(return_value=Mock(ok=False))
    with pytest.raises(RuntimeError, match="collection stopped"):
        asyncio.run(open_listing(page, "https://www.trademe.co.nz/a/marketplace/listing/1"))
    page.goto.assert_awaited_once()


def test_browser_rejects_external_urls_before_navigation():
    page = Mock()
    page.goto = AsyncMock()
    with pytest.raises(ValueError):
        asyncio.run(open_listing(page, "https://evil.example/"))
    page.goto.assert_not_awaited()
