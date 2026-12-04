import asyncio
import json
import os
import re
from datetime import UTC, datetime
from decimal import Decimal
from urllib.parse import urlparse

from playwright.async_api import Error as PlaywrightError
from playwright.async_api import Page, async_playwright

from flipfinder.models import CollectionResult, Listing, SourceReport

SEEDS = {
    "trademe": "https://www.trademe.co.nz/a/marketplace/electronics-photography/digital-cameras/search?search_string=camera&sort_order=expiry_desc",
    "facebook": "https://www.facebook.com/marketplace/auckland/search?query=camera",
}
NZ_REGIONS = (
    "auckland",
    "northland",
    "waikato",
    "bay of plenty",
    "gisborne",
    "hawke's bay",
    "taranaki",
    "manawatu",
    "whanganui",
    "wellington",
    "wairarapa",
    "nelson",
    "tasman",
    "marlborough",
    "west coast",
    "canterbury",
    "otago",
    "southland",
)


class AccessBlocked(RuntimeError):
    pass


def check_access(status: int, url: str, text: str) -> None:
    if (
        status in (401, 403, 429)
        or any(x in urlparse(url).path.lower() for x in ("/login", "/checkpoint", "/challenge"))
        or re.search(
            r"verify you are human|access denied|unusual traffic|security check|"
            r"captcha|temporarily blocked",
            text,
            re.I,
        )
    ):
        raise AccessBlocked(
            "Access requires manual authentication or verification; stopped without retry."
        )
    if status >= 400:
        raise RuntimeError("Marketplace returned an unsuccessful page; collection stopped.")


def cents(value: object) -> int:
    text = str(value).strip().replace("$", "").replace(",", "")
    if not re.fullmatch(r"\d+(?:\.\d{1,2})?", text):
        raise ValueError("Expected an explicit NZD asking price")
    return int(Decimal(text) * 100)


def products(documents: list) -> list[dict]:
    result = []
    for document in documents:
        if isinstance(document, list):
            result.extend(products(document))
        elif isinstance(document, dict):
            if document.get("@type") == "Product":
                result.append(document)
            if isinstance(document.get("@graph"), list):
                result.extend(products(document["@graph"]))
    return result


def parse_product(
    marketplace: str, url: str, documents: list, description: str, delivery_note: str
) -> Listing | None:
    values = products(documents)
    if len(values) != 1:
        raise ValueError("Expected one public product; page format is unsupported.")
    product = values[0]
    offer = product.get("offers")
    if not isinstance(offer, dict) or offer.get("priceCurrency") != "NZD":
        return None
    seller = offer.get("seller", {})
    address = seller.get("address", {}) if isinstance(seller, dict) else {}
    location = ", ".join(
        str(address.get(x, "")) for x in ("addressLocality", "addressRegion")
    ).strip(", ")
    if (
        str(address.get("addressRegion", "")).strip().lower() not in NZ_REGIONS
        or "international" in location.lower()
    ):
        return None
    identity = re.search(r"/(?:listing|item)/(\d+)", urlparse(url).path)
    if not identity:
        raise ValueError("Missing canonical listing identity")
    source_condition = str(offer.get("itemCondition", "")).split("/")[-1] or None
    images = product.get("image", [])
    images = [images] if isinstance(images, str) else images
    model = product.get("model")
    specifications = {
        str(x["name"]): str(x["value"])
        for x in product.get("additionalProperty", [])
        if isinstance(x, dict) and "name" in x and "value" in x
    }
    state = str(offer.get("availability", "")).split("/")[-1]
    return Listing.model_validate(
        dict(
            id=identity[1],
            marketplace=marketplace,
            title=product["name"],
            url=url.split("?")[0].split("#")[0],
            price_cents=cents(offer["price"]),
            delivery_cents=0
            if re.search(r"free shipping nationwide", delivery_note, re.I)
            else None,
            delivery_note=delivery_note[:500] or None,
            location=location,
            description=description[:5000] or None,
            model=model if isinstance(model, str) else None,
            specifications=specifications,
            condition="new" if source_condition == "NewCondition" else None,
            source_condition=source_condition,
            images=images[:12],
            category="cameras",
            availability="active"
            if state == "InStock"
            else "unavailable"
            if state in ("SoldOut", "OutOfStock", "Discontinued")
            else "unknown",
            observed_on=datetime.now(UTC).date(),
        )
    )


async def navigate(page: Page, url: str) -> str:
    await asyncio.sleep(2)
    response = await page.goto(url, wait_until="domcontentloaded", timeout=30000)
    if response is None:
        raise RuntimeError("No marketplace response; collection stopped.")
    text = await page.locator("body").inner_text(timeout=15000)
    check_access(response.status, page.url, text)
    return text


async def collect_source(page: Page, marketplace: str) -> list[Listing]:
    await navigate(page, SEEDS[marketplace])
    selector = (
        "a.tm-marketplace-search-card__detail-section"
        if marketplace == "trademe"
        else 'a[href*="/marketplace/item/"]'
    )
    await page.locator(selector).first.wait_for(state="attached", timeout=15000)
    links = await page.locator(selector).evaluate_all(
        """(nodes)=>nodes.filter(a=>
        !a.classList.contains("tm-marketplace-search-card__detail-section") ||
        a.querySelector('[tmid="buy-now"]')).map(a=>a.href)"""
    )
    urls = list(dict.fromkeys(url.split("?")[0] for url in links))[:6]
    result = []
    for url in urls:
        Listing.marketplace_url(url)
        text = await navigate(page, url)
        await page.locator('script[type="application/ld+json"]').first.wait_for(
            state="attached", timeout=10000
        )
        documents = [
            json.loads(x)
            for x in await page.locator('script[type="application/ld+json"]').all_text_contents()
        ]
        description = ""
        if (
            marketplace == "trademe"
            and await page.locator(".tm-marketplace-listing-body__item-description").count()
        ):
            description = await page.locator(
                ".tm-marketplace-listing-body__item-description"
            ).inner_text()
        shipping = re.search(
            r"(?:Shipping from \$[\d,.]+|Free shipping nationwide|Pick-up only)", text, re.I
        )
        item = parse_product(
            marketplace,
            page.url,
            documents,
            description,
            shipping[0] if shipping else "",
        )
        if item:
            result.append(item)
    if not result:
        raise ValueError(
            "No supported NZD New Zealand products were verified; no successful scan claimed."
        )
    return result


async def collect() -> CollectionResult:
    listings = []
    reports = []
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            headless=True,
            **(
                {"executable_path": os.environ["PLAYWRIGHT_CHROMIUM_PATH"]}
                if os.environ.get("PLAYWRIGHT_CHROMIUM_PATH")
                else {}
            ),
        )
        try:
            for marketplace in SEEDS:
                context = await browser.new_context(locale="en-NZ")
                attempted = datetime.now(UTC).isoformat()
                try:
                    found = await collect_source(await context.new_page(), marketplace)
                    listings.extend(found)
                    reports.append(
                        SourceReport(
                            marketplace=marketplace,
                            status="success",
                            attempted_at=attempted,
                            last_success_at=datetime.now(UTC).isoformat(),
                            count=len(found),
                            message="Verified bounded public NZ camera sample. "
                            "Unknown model, delivery and selling costs remain unknown.",
                        )
                    )
                except AccessBlocked:
                    reports.append(
                        SourceReport(
                            marketplace=marketplace,
                            status="blocked",
                            attempted_at=attempted,
                            count=0,
                            message="Login, challenge or access denial. Stopped; "
                            "use an authorised export until permitted access is available.",
                        )
                    )
                except (
                    PlaywrightError,
                    ValueError,
                    RuntimeError,
                    KeyError,
                    TypeError,
                    json.JSONDecodeError,
                ):
                    reports.append(
                        SourceReport(
                            marketplace=marketplace,
                            status="error",
                            attempted_at=attempted,
                            count=0,
                            message="Public page unavailable, incomplete or unsupported. "
                            "Existing evidence retained; no successful scan claimed.",
                        )
                    )
                finally:
                    await context.close()
        finally:
            await browser.close()
    return CollectionResult(listings=listings, reports=reports)
