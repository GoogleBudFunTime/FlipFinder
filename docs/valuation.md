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

Valuation requires an exact supported identity/specification/condition/category
match and objective practical goods. Explicitly faulty/nonfunctional or specialist
repair goods are excluded. Unknown working/repair status may receive an indicative
market-price estimate, but cannot qualify as a purchase recommendation. Category
names are not an allowlist: newly evidenced categories may qualify, but subjective,
speculative, art/decor, luxury-authentication and antique-collectable branches cannot.
Qualification requires confirmed functionality/no specialist repairs for the
candidate and retained price observations, supported turnover within 30 days,
purchase/resale at most $NZ500 and at most ten documented work minutes.

Collection keeps explicit Product.model or labelled model information. Narrow
source-title recognisers also identify Canon EOS, Nikon D, Sony A, iPhone,
PlayStation, Xbox and Nintendo Switch families. Accessory-only titles are excluded;
capacity, console edition and recorded bundle text must match. A Nintendo source
hardware label `HEG-001` is normalised to Switch OLED only when the title explicitly
says Nintendo Switch and OLED; it cannot become a standard Switch comparison.
Special editions require identical recorded title/edition evidence until richer
source fields are supported. Unsupported or
ambiguous names stay unassessed. These recognisers are not catalogue-discovery
restrictions or a claim that all products are valuatable. For unmodelled furniture,
only dining tables/desks/chairs/bookshelves/wardrobes with explicit material and all
three centimetre dimensions can match by attributes; dimensions/type/material must
agree, and modelled and attribute-defined products are never mixed. Broader
attribute schemas need source examples before expansion. Condition must be stated,
not inferred from `Used`; working/fault/repair statements remain independent.
Costs, work duration and future sale time are never filled from a model name.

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
Verified-sale observations remain in comparison/history evidence, but are excluded
from the fetched asking-list inventory and its purchase/ranking candidates.

New v2 publications also retain each matched comparable's source/identity/public
URL, asking or verified-sale status, actual observed price/date, listed/sold dates
when known, price-retention and valid-duration flags. Per-source raw evidence counts
and active exact-match competition remain separate from retained price evidence.
The price evidence date comes only from retained observations, never a discarded
outlier. Older v2 publications without these optional fields remain readable.

Time basis/reasons explicitly report the valid dated-sale sample and its limits.
Same-day sales mean a minimum one day; missing dates or fewer than three retained
dated sales leave time unknown, including asking-only populations. Listing age and
disappearance never establish a sale. Bounded asking counts are competition evidence,
not market-wide popularity/saturation or calibrated demand. No asking-only duration
is invented without defensible observed demand calibration. The current deployed
generic/unbranded samples have no exact model identities; this prevents genuine
matched live valuations and remains unfinished FF-024 acceptance.

## Full-cost ranking

V2 also carries `rankings`; older v2 publications without them read as empty.
Rankable candidates require an observation in the last seven days and explicitly
known purchase, inbound/outbound delivery, fees, materials/repair and other costs.
Unknown is never zero. Upfront cost includes purchase/inbound/materials/other;
net profit deducts all six terms. Work needs an explicit duration of at most ten
minutes and a description when nonzero. Uplift, when evidenced, is recorded
separately from materials so incremental profit remains visible or unknown.

Net-profit assessment is independent of selling time and recommendation qualification.
Fresh supported resale plus all applicable monetary costs yields numeric full-cost
net profit, including losses and zero. Unknown selling time leaves profit/day and
ordering score null; missing work/qualification prevents a purchase recommendation
but does not erase an otherwise supported monetary result. Fetched-list filters
separate positive net, break-even/loss, needs-checks and unassessed records, with
minimum NZD profit, whole-percentage return on upfront acquisition cost and net-profit
ordering. Unknown/stale/blocked estimates never pass a positive-profit filter.
Explicitly free acquisition with positive net passes a minimum-return threshold;
zero-cost break-even has no defined percentage return. Large result sets paginate
50 rows at a time. Fresh individually verified observations from a partial catalogue
sweep can be assessed; incomplete breadth does not mean each observed item failed.
Blocked/error source observations remain non-actionable, as do unknown costs/time.

Selling time requires at least three matching dated verified sales and uses the
75th-percentile calendar duration (same-day minimum one). Missing history excludes
ranking. Raw net profit/day is shown separately from risk-adjusted ordering:
positive net profit/day × confidence weight (0.6 medium, 0.25 low) ×
min(10, retained dated sales)/10 × retained sales/(retained sales+active asks) ×
10/(10+work minutes) × positive net/(positive net+upfront capital).
All weights are at most one; the engine floors once after integer arithmetic.
Published dated-sale support and retained-price flags are used when present;
older valuation inputs use their recorded sale count. Discarded price outliers
cannot inflate retained support. Unsupported confidence is non-actionable.

Capital return reduces equal-net/day rankings that require more upfront cash.
Zero upfront capital has weight one when net is positive; zero/loss profit keeps
numeric net/day but scores zero. The browser then applies current bankroll,
cash/exposure limits and personalised order as documented in `allocation.md`.
This is conservative heuristic ordering, not an empirically measured sale
probability, monetary expectation or realised profit. Explanation exposes each
weight separately. Only documented work minutes affect handling effort: there is
no additional inconvenience, location, distance or travel-time term.
