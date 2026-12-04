# Daily public NZ collection

The **Fetch data** GitHub Actions workflow uses runner Chrome and runs
`flipfinder --collect` on engine changes, manual dispatch and the daily 17:17 UTC
schedule. The separate **Publish site** workflow builds from its validated public
dataset artifact without scraping. The site links to both workflows
and shows per-source attempt/success times, counts, outcome messages and raw
listing evidence separately from cash-safe recommendations.

Owner-authorised scope covers electronics/photography, computers, gaming,
clothing/fashion, toys/models, books and furniture, using the exact category URLs
and corresponding Facebook Auckland searches in
`engine/src/flipfinder/sources/collector.py`. Each category checks its first public
results page and up to 40 fixed-price detail links. Duplicate links are visited
once across categories. This is bounded coverage, not all marketplace inventory.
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

Category coverage exposes discovered fixed-price links, detail pages visited,
verified NZ listings and outcome messages. Clothing, toys and books join the
practical valuation allowlist. Unknown model/condition/functionality, insufficient
exact comparables and unknown costs still prevent profitability claims; speculative
goods remain excluded by the product scope. No travel-distance scoring is used.

## Facebook account access

Public Playwright navigation currently redirects to login. An account must be
created and verified manually by its owner. Credentials can be stored as GitHub
environment **secrets**, not plaintext variables, scoped only to trusted fetch
code. Secrets do not eliminate two-factor verification or hosted-runner account
checkpoints. No credential inputs or login automation are enabled here. Live
authenticated collection needs an approved setup and verification; a private
manually authenticated runner avoids exporting session state into public workflows.
Never send passwords in chat or commit cookies.
