# Public valuation contract v2

The engine still consumes authorised JSON imports, not a working live collector.
Publication time never becomes a successful live-scan timestamp.
The reader accepts v1 with an empty valuation list; new publications use v2.

Listing observations optionally record `model`, exact `specifications`,
`condition` (`new`, `good`, `fair`, `poor`), `category`, known `functional` and
`specialist_repair` booleans, `observed_on`, `listed_on`, `sold_on`,
`evidence_kind` (`asking` or explicitly `verified_sale`) and `sold_price_cents`.
All dates are ISO dates; all money is integer NZD cents. Missing information is
unknown. Only source-confirmed sales may be imported as verified-sale evidence.

Valuation requires functional goods, explicitly no specialist repair, an exact
model/specification/condition/category match and a practical category. Categories
are electronics, cameras, computers, gaming, bicycles, furniture, appliances,
tools, sports, garden and musical_equipment. Unknown and subjective/speculative
categories are excluded; this is deliberately narrower than fuzzy title matching.

Comparables must be observed within 30 calendar days, never in the future.
Verified sales also need a nonzero sold price and a sold date in that window.
Source IDs count once, using their latest fresh observation. Values below half or
above 1.5 times the median are removed; at least three retained verified sales are
required. Their median receives a 10% conservative discount and medium confidence.
Otherwise at least five retained asking prices are needed: their median receives
a 20% discount, low confidence and an explicit not-verified-sales explanation.
Insufficient evidence produces no resale estimate. These are transparent starting
assumptions, not empirical claims about marketplace liquidity.

`valuations` includes source identity, nullable resale cents, separate raw sale and
asking counts, removed outlier count, confidence, rationale and evidence date.
Public history informs comparisons; private financial outcomes never enter it.
