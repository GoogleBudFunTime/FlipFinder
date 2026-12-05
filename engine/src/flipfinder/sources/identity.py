"""Conservative, source-text identity extraction; never infer costs or sale durations."""

import re

from flipfinder.models import Listing

MODELS = re.compile(
    r"\b(?:Canon\s+EOS\s*(?:\d{2,4}D|R\d{1,2})(?:\s+Mark\s+[IVX]+)?|"
    r"Nikon\s+D\d{2,4}|Sony\s+(?:Alpha\s+)?A\d{1,4}(?:\s+[IVX]+)?|"
    r"(?:Apple\s+)?iPhone\s+\d{1,2}(?:\s+(?:Pro\s+Max|Pro|Plus|Mini))?|"
    r"(?:Sony\s+)?PlayStation\s+[345](?:\s+(?:Pro|Slim))?|"
    r"(?:Microsoft\s+)?Xbox\s+(?:Series\s+[XS]|One(?:\s+[XS])?)|"
    r"Nintendo\s+Switch(?:\s+(?:OLED|Lite))?)\b",
    re.I,
)
ACCESSORY = re.compile(
    r"\b(?:for|compatible|replacement|strap|case|charger|adapter|manual)\b", re.I
)
FAULT = re.compile(
    r"\b(?:not (?:fully )?working|does not (?:fully )?work|doesn't (?:fully )?work|"
    r"faulty|intermittent|occasional issues|"
    r"parts only|for parts|error\s*\d+)\b",
    re.I,
)


def canonical_category(url: str) -> str:
    from urllib.parse import urlparse

    path = urlparse(url).path.split("/listing/")[0].removeprefix("/a/marketplace/")
    groups = {
        "electronics-photography/digital-cameras": "cameras",
        "sports/cycling": "bicycles",
        "building-renovation/tools": "tools",
        "home-living/kitchen": "appliances",
        "home-living/outdoor-garden-conservatory": "garden",
        "home-living/lounge-dining-hall": "furniture",
        "computers": "computers",
        "gaming": "gaming",
        "mobile-phones": "mobile-phones",
        "music-instruments/instruments": "musical_equipment",
        "electronics-photography": "electronics",
        "clothing-fashion": "clothing",
        "toys-models": "toys",
    }
    return next(
        (
            category
            for prefix, category in groups.items()
            if path == prefix or path.startswith(prefix + "/")
        ),
        path,
    )


def enrich_identity(item: Listing) -> Listing:
    description = item.description or ""
    text = f"{item.title}\n{description}"
    model = item.model.strip() if item.model else None
    explicit = re.search(r"^model(?: number)?:\s*([^\n]{1,100})$", description, re.I | re.M)
    if not model and explicit:
        model = explicit[1].strip()
    brand = re.search(r"^brand:\s*([^\n]{1,60})$", description, re.I | re.M)
    make = re.search(r"^make:\s*([^\n]{1,60})$", description, re.I | re.M)
    if not model and brand and make and re.search(r"\d", make[1]):
        model = f"{brand[1].strip()} {make[1].strip()}"
    if not model and not ACCESSORY.search(item.title):
        matches = list(MODELS.finditer(item.title))
        if len(matches) == 1:
            model = re.sub(r"\s+", " ", matches[0][0]).strip()
    if ACCESSORY.search(item.title) and MODELS.search(item.title):
        model = None
    specifications = dict(item.specifications)
    if model:
        model = re.sub(
            r"^(?:Apple\s+(?=iPhone)|Sony\s+(?=PlayStation)|Microsoft\s+(?=Xbox))",
            "",
            model,
            flags=re.I,
        )
        if (
            re.fullmatch(r"Nintendo\s+Switch|HEG[- ]?001", model, re.I)
            and re.search(r"\bNintendo\s+Switch\b", item.title, re.I)
            and re.search(r"\bOLED\b", item.title, re.I)
        ):
            model = "Nintendo Switch OLED"
    if canonical_category(item.url) == "furniture" and not model:
        kind = re.search(r"\b(dining table|desk|chair|bookshelf|wardrobe)\b", item.title, re.I)
        material = re.search(
            r"^material:\s*(oak|pine|wood|steel|aluminium|plastic|particleboard)\s*$",
            description,
            re.I | re.M,
        )
        if kind:
            specifications["product_type"] = kind[0].casefold()
        if material:
            specifications["material"] = material[1].casefold()
        for dimension in ("width", "height", "depth"):
            measured = re.search(
                rf"^{dimension}:\s*(\d+(?:\.\d+)?)\s*cm\s*$", description, re.I | re.M
            )
            if measured:
                specifications[f"{dimension}_cm"] = measured[1].removesuffix(".0") + "cm"
    if model and re.search(r"iphone|playstation|xbox|switch", model, re.I):
        capacities = sorted(set(re.findall(r"\b\d+\s*(?:GB|TB)\b", item.title, re.I)))
        if capacities:
            specifications["capacity"] = ",".join(re.sub(r"\s+", "", x).upper() for x in capacities)
        edition = re.search(r"\b(digital|disc|disk)\s*(?:edition)?\b", item.title, re.I)
        if edition:
            specifications["edition"] = (
                "disc" if edition[1].lower() == "disk" else edition[1].lower()
            )
        elif re.search(r"\bedition\b", item.title, re.I):
            # Special editions require identical recorded titles until richer source fields exist.
            specifications["edition"] = re.sub(r"\s+", " ", item.title).strip().casefold()
    # Bundles require the same recorded bundle text; do not price a body as a lens kit.
    bundle = re.search(r"\b(?:with|includes?|bundle|kit)\b.*|[+].*", item.title, re.I)
    if bundle:
        specifications["bundle"] = bundle[0].strip().casefold()
    condition = item.condition
    if condition is None and not re.search(
        r"\bnot (?:in )?(?:excellent|good|fair) condition\b", description, re.I
    ):
        stated = re.search(r"\b(excellent|good|fair)\s+(?:used\s+)?condition\b", description, re.I)
        if stated:
            condition = "fair" if stated[1].lower() == "fair" else "good"
        else:
            labelled = re.search(
                r"^condition:\s*(?:(?:pre-?owned|used)(?:\s+but)?\s+)?"
                r"(excellent|good|fair)\b",
                description,
                re.I | re.M,
            )
            if labelled:
                condition = "fair" if labelled[1].lower() == "fair" else "good"
    functional = item.functional
    specialist = item.specialist_repair
    if FAULT.search(text):
        functional = False
    elif re.search(r"\b(?:untested|not tested)\b", description, re.I):
        functional = None if functional is not False else False
    elif re.search(
        r"\b(?:fully (?:functional|working)|tested (?:and )?working|"
        r"(?:good|excellent|full) working (?:order|condition))\b",
        description,
        re.I,
    ):
        functional = True if functional is not False else False
    if re.search(r"\bno (?:repairs|faults|issues) (?:needed|required|found)\b", description, re.I):
        specialist = False if specialist is not True else True
    if re.search(r"\bspecialist repair(?:s)? (?:needed|required)\b", description, re.I):
        specialist = True
    return Listing.model_validate(
        item.model_dump()
        | {
            "model": model,
            "specifications": specifications,
            "condition": condition,
            "functional": functional,
            "specialist_repair": specialist,
            "category": canonical_category(item.url)
            if item.marketplace == "trademe"
            else item.category,
        }
    )
