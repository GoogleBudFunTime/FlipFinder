import asyncio
import json
import os
import re
import sqlite3
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from time import monotonic
from urllib.parse import quote, urlparse

from playwright.async_api import Error as PlaywrightError
from playwright.async_api import Page, async_playwright

from flipfinder.models import CategoryReport, CollectionResult, Listing, SourceReport
from flipfinder.sources.catalogue import ROOT, Catalogue, catalogue_url
from flipfinder.sources.identity import canonical_category, enrich_identity
from flipfinder.valuation import comparison_query, eligible, same_identity

CATEGORIES = {
    "electronics": ("electronics-photography", "electronics"),
    "computers": ("computers", "computers"),
    "gaming": ("gaming", "video games"),
    "clothing": ("clothing-fashion", "clothing"),
    "toys": ("toys-models", "toys"),
    "books": ("books", "books"),
    "furniture": ("s/furniture/k1c0-4", "furniture"),
    "cameras": ("electronics-photography/digital-cameras", "camera"),
    "bicycles": ("sports/cycling", "bicycle"),
    "appliances": ("home-living/kitchen", "appliance"),
    "tools": ("building-renovation/tools", "tools"),
    "sports": ("sports", "sports equipment"),
    "garden": ("home-living/outdoor-garden-conservatory", "garden tools"),
    "musical_equipment": ("music-instruments/instruments", "musical instruments"),
}
SEEDS = {
    "trademe": {
        category: f"https://www.trademe.co.nz/a/marketplace/{path}"
        for category, (path, _) in CATEGORIES.items()
    },
    "facebook": {
        category: f"https://www.facebook.com/marketplace/auckland/search?query={quote(query)}"
        for category, (_, query) in CATEGORIES.items()
    },
}
MAX_DETAILS_PER_CATEGORY = 10
CATALOGUE_PAGE_BUDGET = 12
CATALOGUE_DETAIL_BUDGET = 80
COMPARABLE_SEARCH_BUDGET = 4
COMPARABLE_DETAIL_BUDGET = 5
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


def check_access(status: int, url: str, text: str, *, allow_login: bool = False) -> None:
    blocked_paths = ("/checkpoint", "/challenge", "/two_step_verification", "/two_factor") + (
        () if allow_login else ("/login",)
    )
    if (
        status in (401, 403, 429)
        or any(x in urlparse(url).path.lower() for x in blocked_paths)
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


async def sign_in_facebook(page: Page) -> None:
    email = os.environ.get("FACEBOOK_EMAIL", "")
    password = os.environ.get("FACEBOOK_PASSWORD", "")
    if not email and not password:
        return
    if not email or not password:
        raise AccessBlocked("Both Facebook secrets must be configured; stopped without retry.")
    try:
        await asyncio.sleep(2)
        response = await page.goto(
            "https://www.facebook.com/login/", wait_until="domcontentloaded", timeout=30000
        )
        if response is None or urlparse(page.url).hostname not in (
            "facebook.com",
            "www.facebook.com",
        ):
            raise AccessBlocked("Trusted Facebook sign-in page unavailable; stopped without retry.")
        text = await page.locator("body").inner_text(timeout=15000)
        check_access(response.status, page.url, text, allow_login=True)
        await page.locator("input#email").fill(email, timeout=10000)
        await page.locator("input#pass").fill(password, timeout=10000)
        await page.locator('button[name="login"]').click(timeout=10000)
        await page.wait_for_url(
            lambda url: "/login" not in urlparse(url).path,
            wait_until="domcontentloaded",
            timeout=15000,
        )
        check_access(200, page.url, await page.locator("body").inner_text(timeout=10000))
    except PlaywrightError:
        raise AccessBlocked(
            "Facebook sign-in needs manual verification; stopped without retry."
        ) from None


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
    marketplace: str,
    url: str,
    documents: list,
    description: str,
    delivery_note: str,
    *,
    category: str = "cameras",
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
            category=category,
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


def parse_trademe_dom(url: str, text: str, fields: dict, category: str) -> Listing | None:
    """Read the observed Koru listing layout when Product JSON-LD is absent."""
    location = re.search(r"Seller located in ([^\n]+)", text)
    if not location or location[1].split(",")[-1].strip().lower() not in NZ_REGIONS:
        return None
    identity = re.search(r"/listing/(\d+)", urlparse(url).path)
    if not identity or not fields.get("title") or not fields.get("price"):
        raise ValueError("Missing explicit fixed-price listing fields")
    condition = re.search(r"Condition:\s*\n([^\n]+)", text)
    shipping = re.search(
        r"Shipping from \$[\d,.]+|Free shipping within New Zealand|Pick-up only", text, re.I
    )
    return Listing.model_validate(
        dict(
            id=identity[1],
            marketplace="trademe",
            title=fields["title"],
            url=url.split("?")[0],
            price_cents=cents(fields["price"]),
            location=location[1],
            category=category,
            description=(fields.get("description") or "")[:5000] or None,
            source_condition=condition[1].strip() if condition else None,
            condition="new" if condition and condition[1].strip().lower() == "new" else None,
            delivery_cents=0
            if shipping and shipping[0].lower() == "free shipping within new zealand"
            else None,
            delivery_note=shipping[0] if shipping else None,
            images=fields.get("images", [])[:12],
            availability="active",
            observed_on=datetime.now(UTC).date(),
        )
    )


async def read_listing(page: Page, marketplace: str, url: str, category: str) -> Listing | None:
    text = await navigate(page, url)
    await page.locator("h1").first.wait_for(state="visible", timeout=10000)
    documents = [
        json.loads(x)
        for x in await page.locator('script[type="application/ld+json"]').all_text_contents()
    ]
    if marketplace == "trademe" and not products(documents):
        await page.locator(".tm-koru-buy-now__buy-now-price").wait_for(
            state="visible", timeout=10000
        )
        text = await page.locator("body").inner_text(timeout=10000)
        check_access(200, page.url, text)
        fields = await page.evaluate("""()=>({
            title:document.querySelector('h1')?.textContent.trim(),
            price:document.querySelector('.tm-koru-buy-now__buy-now-price')?.textContent.trim(),
            description:document.querySelector('.tm-koru-listing-description__content')?.innerText,
            images:[...new Set([...document.querySelectorAll('tm-gallery img')]
            .map(x=>x.src).filter(x=>x.startsWith('https://trademe.tmcdn.co.nz/photoserver/full/')))]
        })""")
        item = parse_trademe_dom(page.url, text, fields, category)
        return enrich_identity(item) if item else None
    description = ""
    if (
        marketplace == "trademe"
        and await page.locator(".tm-marketplace-listing-body__item-description").count()
    ):
        description = await page.locator(
            ".tm-marketplace-listing-body__item-description"
        ).inner_text()
    shipping = re.search(
        r"Shipping from \$[\d,.]+|Free shipping nationwide|Pick-up only", text, re.I
    )
    item = parse_product(
        marketplace,
        page.url,
        documents,
        description,
        shipping[0] if shipping else "",
        category=category,
    )
    return enrich_identity(item) if item else None


async def collect_comparables(
    page: Page,
    candidates: list[Listing],
    database: Path,
) -> tuple[list[Listing], list[CategoryReport]]:
    """Bounded model searches share identity and freshness rules with valuation."""
    connection = sqlite3.connect(database)
    result, reports = [], []
    seen = {item.url for item in candidates}
    seen_ids = {item.id for item in candidates}
    deadline = monotonic() + 4 * 60
    connection.execute(
        "CREATE TABLE IF NOT EXISTS comparable_searches "
        "(identity TEXT PRIMARY KEY, attempted_at TEXT NOT NULL, report TEXT NOT NULL)"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS comparable_candidates "
        "(identity TEXT PRIMARY KEY, payload TEXT NOT NULL)"
    )
    identities = {}
    for item in candidates:
        if eligible(item):
            key = json.dumps(
                [
                    re.sub(r"\s+", "", comparison_query(item)).casefold(),
                    item.category,
                    item.condition,
                    item.specifications,
                ],
                sort_keys=True,
            )
            identities.setdefault(key, item)
            connection.execute(
                "INSERT OR REPLACE INTO comparable_candidates VALUES (?,?)",
                (key, item.model_dump_json()),
            )
    connection.commit()
    current_keys = set(identities)
    searches = 0
    try:
        for attempted_at, saved_report in connection.execute(
            "SELECT attempted_at,report FROM comparable_searches"
        ):
            saved = CategoryReport.model_validate_json(saved_report)
            age = (datetime.now(UTC) - datetime.fromisoformat(attempted_at)).days
            if saved.status == "blocked" and 0 <= age < 7:
                return [], [
                    saved.model_copy(
                        update={
                            "discovered": 0,
                            "visited": 0,
                            "count": 0,
                            "message": f"Cached denial from {attempted_at}; no requests. "
                            f"{saved.message}",
                        }
                    )
                ]
        queued = connection.execute(
            "SELECT candidates.identity,candidates.payload FROM comparable_candidates candidates "
            "LEFT JOIN comparable_searches searches ON candidates.identity=searches.identity "
            "ORDER BY searches.attempted_at IS NOT NULL,searches.attempted_at,candidates.identity"
        ).fetchall()
        for key, payload in queued:
            item = Listing.model_validate_json(payload)
            if searches >= COMPARABLE_SEARCH_BUDGET or monotonic() >= deadline:
                break
            now = datetime.now(UTC)
            previous = connection.execute(
                "SELECT attempted_at,report FROM comparable_searches WHERE identity=?", (key,)
            ).fetchone()
            if previous and 0 <= (now - datetime.fromisoformat(previous[0])).days < 7:
                if key not in current_keys:
                    continue
                saved = CategoryReport.model_validate_json(previous[1])
                reports.append(
                    saved.model_copy(
                        update={
                            "discovered": 0,
                            "visited": 0,
                            "count": 0,
                            "message": f"Cached search from {previous[0]}; no new request. "
                            f"{saved.message}",
                        }
                    )
                )
                if saved.status == "blocked":
                    break
                continue
            searches += 1
            query = comparison_query(item)
            url = f"{ROOT}/search?search_string={quote(query, safe='')}"
            discovered = visited = 0
            before = len(result)
            status, message = "partial", "Insufficient exact matches in this bounded asking sample."
            try:
                await navigate(page, url)
                final = urlparse(page.url)
                if final.hostname not in (
                    "trademe.co.nz",
                    "www.trademe.co.nz",
                ) or not final.path.startswith("/a/marketplace/"):
                    raise ValueError("Comparable search left the allowed public catalogue")
                await page.locator('a[href*="/listing/"]').first.wait_for(
                    state="attached", timeout=10000
                )
                links = await page.locator('a[href*="/listing/"]').evaluate_all(
                    "(nodes)=>nodes.map(a=>a.href)"
                )
                urls = list(
                    dict.fromkeys(
                        value
                        for link in links
                        if (value := catalogue_url(link)) and "/listing/" in value
                    )
                )
                discovered = len(urls)
                for target in [value for value in urls if value not in seen][
                    :COMPARABLE_DETAIL_BUDGET
                ]:
                    if monotonic() >= deadline:
                        break
                    seen.add(target)
                    visited += 1
                    try:
                        other = await read_listing(
                            page, "trademe", target, canonical_category(target)
                        )
                    except AccessBlocked:
                        raise
                    except (PlaywrightError, ValueError, RuntimeError, KeyError, TypeError):
                        check_access(
                            200, page.url, await page.locator("body").inner_text(timeout=5000)
                        )
                        continue
                    if (
                        other
                        and other.id != item.id
                        and other.id not in seen_ids
                        and same_identity(item, other)
                        and other.availability == "active"
                    ):
                        result.append(other)
                        seen_ids.add(other.id)
                if len(result) - before >= 5:
                    status, message = (
                        "success",
                        "Five exact-identity active asking observations; not verified sales.",
                    )
            except AccessBlocked:
                status, message = (
                    "blocked",
                    "Access denial/challenge; stopped comparable searches without retry.",
                )
            except (PlaywrightError, ValueError, RuntimeError, KeyError, TypeError):
                status, message = (
                    "error",
                    "Public model search unsupported or unavailable; no result fabricated.",
                )
                try:
                    check_access(200, page.url, await page.locator("body").inner_text(timeout=5000))
                except AccessBlocked:
                    status, message = "blocked", "Access denial; stopped comparable searches."
                except PlaywrightError:
                    pass
            report = CategoryReport(
                category=f"Comparable search: {query}",
                status=status,
                discovered=discovered,
                visited=visited,
                count=len(result) - before,
                message=f"{message} Search: {url}",
            )
            connection.execute(
                "INSERT OR REPLACE INTO comparable_searches VALUES (?,?,?)",
                (key, now.isoformat(), report.model_dump_json()),
            )
            connection.commit()
            reports.append(report)
            if status == "blocked":
                break
        return result, reports
    finally:
        connection.close()


async def collect_catalogue(page: Page, database: Path) -> tuple[list[Listing], list, dict]:
    catalogue = Catalogue(database)
    result = []
    coverage = []
    now = datetime.now(UTC)
    blocked = False
    deadline = monotonic() + 18 * 60
    try:
        for slot in range(CATALOGUE_PAGE_BUDGET):
            if monotonic() >= deadline:
                break
            task = catalogue.next("page", slot, now)
            if task is None:
                break
            url, category = task
            status, message, discovered = "success", "Public catalogue page inspected.", 0
            try:
                await navigate(page, url)
                selector = 'a[href*="/a/marketplace/"]'
                await page.locator(selector).first.wait_for(state="attached", timeout=15000)
                links = await page.locator(selector).evaluate_all(
                    "(nodes)=>nodes.map(a=>({url:a.href,label:a.textContent.trim()}))"
                )
                parent = urlparse(url).path.rstrip("/")
                actual = catalogue_url(page.url)
                if actual is None:
                    raise ValueError("Redirect left permitted catalogue routes.")
                actual_parent = urlparse(actual).path
                for link in links:
                    target = catalogue_url(link["url"])
                    if target is None:
                        continue
                    path = urlparse(target).path
                    if re.search(r"/listing/[0-9]+$", path):
                        if path.startswith(parent + "/") or actual_parent.startswith(
                            "/a/marketplace/s/"
                        ):
                            catalogue.add(
                                target,
                                "detail",
                                path.split("/listing/")[0].removeprefix("/a/marketplace/"),
                            )
                            discovered += 1
                    elif (
                        path.startswith(parent + "/") and path.count("/") == parent.count("/") + 1
                    ) or (
                        path.startswith(
                            "/a/marketplace/s/" + category.removeprefix("s/").split("/")[0] + "-"
                        )
                        and not urlparse(target).query
                    ):
                        catalogue.add(target, "page", path.removeprefix("/a/marketplace/"))
                next_links = await page.locator(
                    'a[rel="next"], a[aria-label^="Next page"], a[aria-label="Next"], '
                    'a[aria-label="Go to page Next"], a[aria-label="Go to next page"]'
                ).evaluate_all("(nodes)=>nodes.map(a=>a.href)")
                for href in next_links:
                    target = catalogue_url(href)
                    if target and target != url and urlparse(target).path == actual_parent:
                        catalogue.add(target, "page", category)
                if (
                    url != ROOT
                    and not discovered
                    and not next_links
                    and not any(
                        catalogue_url(link["url"])
                        and urlparse(link["url"]).path.startswith(parent + "/")
                        for link in links
                    )
                ):
                    status, message = (
                        "error",
                        "No recognised results or child categories; not an empty-market claim.",
                    )
            except AccessBlocked:
                status, message, blocked = (
                    "blocked",
                    "Access denial; stopped catalogue traversal.",
                    True,
                )
            except (PlaywrightError, ValueError, RuntimeError, KeyError, TypeError):
                status, message = (
                    "error",
                    "Unsupported catalogue page; progress retained for later inspection.",
                )
            catalogue.finish(url, status, message, now)
            coverage.append(
                CategoryReport(
                    category=category,
                    status=status,
                    discovered=discovered,
                    visited=0,
                    count=0,
                    message=message,
                )
            )
            if blocked:
                break
        if not blocked:
            for slot in range(CATALOGUE_DETAIL_BUDGET):
                if monotonic() >= deadline:
                    break
                task = catalogue.next("detail", slot, now)
                if task is None:
                    break
                url, category = task
                status, message = "success", "Fresh public fixed-price observation."
                item = None
                try:
                    item = await read_listing(page, "trademe", url, category)
                    if item is None:
                        status, message = "error", "No supported NZD fixed-price observation."
                except AccessBlocked:
                    status, message, blocked = (
                        "blocked",
                        "Access denial; stopped all further details.",
                        True,
                    )
                except (PlaywrightError, ValueError, RuntimeError, KeyError, TypeError):
                    status, message = (
                        "error",
                        "Detail unsupported; no price, condition or cost invented.",
                    )
                if item:
                    result.append(item)
                catalogue.finish(url, status, message, now)
                coverage.append(
                    CategoryReport(
                        category=category,
                        status=status,
                        discovered=0,
                        visited=1,
                        count=int(item is not None),
                        message=message,
                    )
                )
                if blocked:
                    break
        grouped = {}
        for report in coverage:
            previous = grouped.get(report.category)
            if previous is None:
                grouped[report.category] = report
                continue
            previous.discovered += report.discovered
            previous.visited += report.visited
            previous.count += report.count
            if report.status != "success":
                previous.status = report.status
                previous.message = report.message
            if previous.status == "error" and previous.count:
                previous.status = "partial"
        return result, list(grouped.values()), catalogue.summary()
    finally:
        catalogue.close()


async def collect_source(
    page: Page, marketplace: str
) -> tuple[list[Listing], list[CategoryReport]]:
    result = []
    coverage = []
    seen = set()
    for category, seed in SEEDS[marketplace].items():
        scope = "home-living" if category == "furniture" else CATEGORIES[category][0]
        selector = (
            f'a[href*="/marketplace/{scope}/"][href*="/listing/"]'
            if marketplace == "trademe"
            else 'a[href*="/marketplace/item/"]'
        )
        discovered = visited = 0
        before = len(result)
        status = "success"
        message = (
            "First public results page; fixed-price NZ products only. "
            "No full-market coverage claimed."
        )
        try:
            await navigate(page, seed)
            await page.locator(selector).first.wait_for(state="attached", timeout=15000)
            links = await page.locator(selector).evaluate_all(
                """(nodes)=>nodes.filter(a=>
                !a.href.includes('trademe.co.nz') ||
                (a.querySelector('[tmid="buy-now"]') &&
                !(a.querySelector('[tmid="region"]')?.getAttribute('aria-label') ||
                a.querySelector('[class*="location"]')?.textContent || '')
                .includes('International')))
                .map(a=>a.href)"""
            )
            urls = list(dict.fromkeys(url.split("?")[0] for url in links))
            if marketplace == "trademe":
                urls = [
                    url for url in urls if urlparse(url).path.startswith(f"/a/marketplace/{scope}/")
                ]
            discovered = len(urls)
            for url in urls[:MAX_DETAILS_PER_CATEGORY]:
                if url in seen:
                    continue
                if any(part in url for part in ("/rare-collectable/", "/antiques-collectables/")):
                    continue
                Listing.marketplace_url(url)
                seen.add(url)
                visited += 1
                try:
                    item = await read_listing(page, marketplace, url, category)
                except (PlaywrightError, ValueError, KeyError, TypeError):
                    check_access(200, page.url, await page.locator("body").inner_text(timeout=5000))
                    status = "partial"
                    message = (
                        "Some detail pages were unsupported; "
                        "remaining verified category observations retained."
                    )
                    continue
                if item and not any(old.id == item.id for old in result):
                    result.append(item)
            if not urls:
                status = "error"
                message = "No supported fixed-price links found on the public page."
        except AccessBlocked:
            status = "blocked"
            message = (
                "Login, challenge or access denial. Stopped all further categories for this source."
            )
        except (PlaywrightError, ValueError, RuntimeError, KeyError, TypeError):
            status = "partial" if len(result) > before else "error"
            message = (
                "Public page unavailable or unsupported. Verified observations retained; "
                "no complete category scan claimed."
            )
        coverage.append(
            CategoryReport(
                category=category,
                status=status,
                discovered=discovered,
                visited=visited,
                count=len(result) - before,
                message=message,
            )
        )
        if status == "blocked":
            break
    return result, coverage


async def collect(database: Path) -> CollectionResult:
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
                    page = await context.new_page()
                    if marketplace == "facebook":
                        await sign_in_facebook(page)
                    catalogue = None
                    if marketplace == "trademe":
                        found, coverage, catalogue = await collect_catalogue(page, database)
                        if not any(row.status == "blocked" for row in coverage):
                            comparisons, searches = await collect_comparables(page, found, database)
                            found.extend(comparisons)
                            coverage.extend(searches)
                    else:
                        found, coverage = await collect_source(page, marketplace)
                    listings.extend(found)
                    status = (
                        "blocked"
                        if any(x.status == "blocked" for x in coverage)
                        else "partial"
                        if any(x.status != "success" for x in coverage)
                        or (
                            catalogue
                            and (catalogue["pages_pending"] or catalogue["details_pending"])
                        )
                        else "success"
                        if found
                        else "error"
                    )
                    reports.append(
                        SourceReport(
                            marketplace=marketplace,
                            status=status,
                            attempted_at=attempted,
                            last_success_at=datetime.now(UTC).isoformat()
                            if status == "success"
                            else None,
                            count=len(found),
                            coverage=coverage,
                            catalogue=catalogue,
                            message=(
                                "Login or access denial; stopped. "
                                "Use an authorised export until permitted access is available."
                            )
                            if status == "blocked"
                            else (
                                f"Verified {len(found)} NZ listings across "
                                f"{len(coverage)} category attempts. "
                                "Unknown costs and evidence stay unknown; review category coverage."
                            ),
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
