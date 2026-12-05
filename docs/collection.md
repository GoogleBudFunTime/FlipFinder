# Daily public NZ collection

The **Fetch data** GitHub Actions workflow uses runner Chrome and runs
`flipfinder --collect` on engine changes, manual dispatch and the daily 17:17 UTC
schedule. The separate **Publish site** workflow builds from its validated public
dataset artifact without scraping. The site links to both workflows
and shows per-source attempt/success times, counts, outcome messages and raw
listing evidence separately from cash-safe recommendations.

Owner-authorised Trade Me scope starts at `https://www.trademe.co.nz/a/marketplace`
and follows discovered child categories and observed same-category next-page links.
Motors, property, jobs, services and non-catalogue navigation are excluded. The
private history SQLite artifact also stores a deduplicated catalogue page/detail
frontier, so later runs resume pending work instead of returning to fourteen fixed
searches. Budgets are 12 catalogue pages and 80 detail pages, with an 18-minute
Trade Me traversal deadline checked between navigations. New and seven-day-old
tasks share capacity: every fourth slot prefers refreshes, others prefer unseen
tasks. Failed/blocked tasks are retained and eligible for a later scheduled refresh;
there is no immediate retry. Cumulative queue counts expose inspected, pending and
failed pages/details and their report date; this is not complete-market coverage or
fresh daily yield. Root/child pagination can change while a sweep is in progress.

Facebook retains the fourteen Auckland searches in `sources/collector.py`, first
page and up to ten details each (140 details). It is independent of the Trade Me
frontier. Catalogue discovery includes unsuitable categories; valuation excludes
unsuitable goods after discovery instead of using a collection allowlist.
Requests are sequential with two-second minimum spacing, 30-second navigation
timeouts, fresh unauthenticated contexts and no retries. A page-format error is
reported per category, preserving other verified observations; access denial stops
the whole source, including remaining categories. Trade Me auction-only bids are
excluded; they are not purchase prices.
Only explicit NZD offers with a recognised New Zealand seller region are retained.

Login redirects, denial, rate limiting and challenges stop that source immediately.
No session cookies, credentials, browser state, seller identities, private messages
or financial records are collected or exported. Use authorised JSON exports while
Facebook requires authentication; no bypass or stealth is enabled.

Public product structured data supplies price, model/specifications and condition
when explicit, plus public image references. Product descriptions are bounded to
5,000 characters. Listed dates, exact inbound delivery, functionality and all other
costs remain unknown when the source cannot establish them. “Shipping from” is not
an exact delivery quote. Images are referenced only; the dashboard sends users to
the original listing for photos. No source asking price is a verified sale.

Each source outcome persists in private engine-history artifacts alongside public
observations. Failed sources retain prior observations with their original dates;
recommendations exclude failed sources and stale evidence. Partial fetches never
advance the last fully completed scan. Source-specific successes are dated
independently. A partial collection publishes visible warnings and listings from
successful sources rather than presenting an empty result as complete success.

Initial live verification on 2026-12-04 captured six Trade Me camera listings and stopped
Facebook at its login redirect. Fixture support for Facebook product metadata
does not establish successful authenticated Facebook listing collection. FF-003
must remain incomplete until its full live acceptance is established.

Category coverage exposes discovered listing links, detail pages visited,
verified NZ listings and outcome messages. Category names are not a valuation allowlist:
new categories qualify only through the same objective evidence. Explicit art/decor,
luxury/authentication, collectible/speculative and nonfunctional/specialist-repair goods
are excluded even inside a normally practical seed. Unknown model/condition/functionality,
insufficient exact comparables and unknown costs still prevent profitability claims.
Qualification requires conservative resale from at least three exact dated sales (or
five asking comparables for a resale-only estimate), supported sale duration within
30 days, purchase/resale no more than $NZ500, and no more than ten documented work
minutes. These are conservative product thresholds, not measured market probabilities.
Asking-only resale without supported time does not qualify. Each valuation publishes
its qualification result and reason. No travel-distance scoring is used.

## Facebook account access

Public Playwright navigation currently redirects to login. An account must be
created and verified manually by its owner. Credentials can be stored as GitHub
environment **secrets**, not plaintext variables, scoped only to trusted fetch
code. Secrets do not eliminate two-factor verification or hosted-runner account
checkpoints. Optional standard Playwright form sign-in is available:

1. Manually create or choose an authorised account and finish its verification.
   An account also needs actual Marketplace access; credentials alone do not grant it.
2. In GitHub Settings → Environments → `marketplace`, add environment secrets
   `FACEBOOK_EMAIL` and `FACEBOOK_PASSWORD`. Restrict this environment to trusted
   `main` fetch code. Do not use plaintext environment variables.
3. Run **Fetch data** manually. Both secrets are passed only to its collection step.
   With neither secret, public-only collection continues. A single configured secret
   fails closed before any login navigation.
4. The collector submits the ordinary login form once. It stops on invalid login,
   two-factor/checkpoint/challenge, denial or unsupported page format. Complete any
   required verification manually; no challenge solving or automatic retry exists.

Authentication stays in that fresh in-memory source context and is discarded on
close. Cookies, browser state, passwords, private messages and account details are
never saved to history, dataset artifacts, Pages or workflow logs. **Publish site**
does not receive Facebook secrets. No account or secret has been provisioned by
this implementation, and authenticated live compatibility remains unverified.
A private manually authenticated runner is an alternative if hosted verification
is required. Never send passwords in chat or commit cookies.

## Daily yield and selection

The target is approximately 50–100 fresh distinct candidates, not 50 guaranteed
buys. Each publication includes `discovery_summary` for its current observation
batch only. Retained failed-source history is not counted again. Exact source IDs
and evidenced cross-post identities are deduplicated before candidate counts.
Discovered-link counts may repeat between categories; verified observation counts
are raw asking records, not verified sales or recommendations.

The summary reports fresh active (seven-day observation window), resale-valued,
evidence-qualified, healthy-source positive-rank and shortlisted counts separately,
with category distribution and exclusion reasons. All are dated publication-time
counts. Private cash eligibility is calculated only in the browser. Imports and
rebuilds are labelled as such and never become live scans.

At most 100 rankable candidates are selected by descending published adjusted score,
then marketplace and listing ID. No unsuitable-category quotas or evidence
relaxation fill shortfalls. Fetched observations remain available for inspection;
the browser uses the published shortlist for recommendations and applies current
freshness, personal suppression, cash, preferences and dynamic exposure afterward.
Trade Me catalogue traversal follows the budgets above. After traversal, up to four
distinct supported identities receive one public keyword search each, with at most
five previously unvisited detail pages per search and a four-minute comparison
deadline checked between navigations. Thus comparison work adds at most four
search pages and twenty detail pages, not an unbounded per-listing fan-out. Query
text comes from the recorded model or supported exact attribute identity. Search
hits alone are never comparables: detail identity, category, condition and all
recorded price-relevant specifications must match; accessories, incompatible bundles,
faulty goods, unavailable stock and duplicates are excluded.

Private SQLite `comparable_candidates` retains pending source-backed identities,
so work resumes even when the next catalogue batch contains different products.
Unsearched identities receive capacity before refreshes. `comparable_searches` retains the identity/condition/specification
query key, dated result counts and public query URL. A seven-day cache suppresses
repeat searches (including insufficient results); different identities consume
subsequent bounded capacity. Cached reports identify their original date and add
zero new discoveries/visits/observations. Historical observations remain subject to
the independent 30-day evidence window. Denials stop comparison work immediately;
cached denials also stop that search stage until refresh. The report distinguishes
insufficient matching evidence, unsupported pages, denials and cached outcomes.
Facebook remains fourteen bounded category searches; its blocked state does not
prevent independently supported Trade Me pricing assessments.

Consecutive hosted daily runs and actual mixed-category qualified yield remain
separate acceptance evidence. Neither a large historical database nor fixture
shortlists establish those outcomes.
