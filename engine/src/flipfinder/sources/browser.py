from playwright.async_api import Page


async def open_listing(page: Page, url: str) -> None:
    """Open a validated listing with bounded navigation; never retry access denials."""
    from flipfinder.models import Listing

    Listing.marketplace_url(url)
    response = await page.goto(url, wait_until="domcontentloaded", timeout=30_000)
    if response is None or not response.ok:
        raise RuntimeError("Marketplace did not return a successful page; collection stopped")
    if any(part in page.url.lower() for part in ("/login", "/checkpoint", "/challenge")):
        raise RuntimeError("Marketplace requires manual authentication or verification")
