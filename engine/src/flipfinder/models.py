from datetime import date
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Listing(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    marketplace: Literal["facebook", "trademe"]
    title: str = Field(min_length=1)
    url: str
    price_cents: int = Field(ge=0, le=9_007_199_254_740_991, strict=True)
    delivery_cents: int | None = Field(default=None, ge=0, le=9_007_199_254_740_991, strict=True)
    location: str | None = None
    cross_post_id: str | None = Field(default=None, min_length=1)
    availability: Literal["active", "unavailable", "unknown"] = "unknown"
    model: str | None = None
    specifications: dict[str, str] = Field(default_factory=dict)
    condition: Literal["new", "good", "fair", "poor"] | None = None
    category: str | None = None
    functional: bool | None = Field(default=None, strict=True)
    specialist_repair: bool | None = Field(default=None, strict=True)
    evidence_kind: Literal["asking", "verified_sale"] = "asking"
    sold_price_cents: int | None = Field(default=None, ge=0, le=9_007_199_254_740_991, strict=True)
    observed_on: date | None = None
    listed_on: date | None = None
    sold_on: date | None = None
    selling_delivery_cents: int | None = Field(
        default=None, ge=0, le=9_007_199_254_740_991, strict=True
    )
    fees_cents: int | None = Field(default=None, ge=0, le=9_007_199_254_740_991, strict=True)
    repair_cents: int | None = Field(default=None, ge=0, le=9_007_199_254_740_991, strict=True)
    other_cents: int | None = Field(default=None, ge=0, le=9_007_199_254_740_991, strict=True)
    work_description: str | None = None
    work_minutes: int | None = Field(default=None, ge=0, le=1440, strict=True)
    value_uplift_cents: int | None = Field(
        default=None, ge=0, le=9_007_199_254_740_991, strict=True
    )

    @field_validator("url")
    @classmethod
    def marketplace_url(cls, value: str) -> str:
        url = urlparse(value)
        hosts = {"facebook.com", "www.facebook.com", "trademe.co.nz", "www.trademe.co.nz"}
        if url.scheme != "https" or url.hostname not in hosts or url.username or url.password:
            raise ValueError("Expected an HTTPS Facebook Marketplace or Trade Me URL")
        if "facebook.com" in url.hostname and not url.path.startswith("/marketplace/item/"):
            raise ValueError("Expected a Facebook Marketplace item URL")
        return value
