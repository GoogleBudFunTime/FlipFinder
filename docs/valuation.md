# Public valuation contract v2

The engine consumes authorised JSON imports and bounded public collection.
Imports never advance a successful live-scan timestamp; live source outcomes are
described in `collection.md`.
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

## Full-cost ranking

V2 also carries `rankings`; older v2 publications without them read as empty.
Rankable candidates require an observation in the last seven days and explicitly
known purchase, inbound/outbound delivery, fees, materials/repair and other costs.
Unknown is never zero. Upfront cost includes purchase/inbound/materials/other;
net profit deducts all six terms. Work needs an explicit duration of at most ten
minutes and a description when nonzero. Uplift, when evidenced, is recorded
separately from materials so incremental profit remains visible or unknown.

Selling time requires at least three matching dated verified sales and uses the
75th-percentile calendar duration (same-day minimum one). Missing history excludes
ranking. Raw net profit/day is shown separately from risk-adjusted ordering:
positive net profit/day × confidence weight (0.6 medium, 0.25 low) × recorded
sales/(sales+asks) × 10/(10+work minutes). This is a deliberately conservative
evidence/competition weight, not an empirically measured sale probability.
Negative-profit opportunities have zero score. No location/travel term exists.
