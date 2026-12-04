# Daily public NZ collection

The **Fetch data** GitHub Actions workflow uses runner Chrome and runs
`flipfinder --collect` on engine changes, manual dispatch and the daily 17:17 UTC
schedule. The separate **Publish site** workflow builds from its validated public
dataset artifact without scraping. The site links to both workflows
runs and shows per-source attempt/success times, counts, outcome messages and raw
listing evidence separately from cash-safe recommendations.

Current owner-authorised scope is a small camera sample, using the exact public
seed URLs in `engine/src/flipfinder/sources/collector.py`: Trade Me digital cameras
and Facebook Marketplace Auckland camera search. One search page and at most six
detail pages per source, sequential navigation, two-second minimum spacing,
30-second navigation timeouts, fresh unauthenticated browser contexts and no
retries. Trade Me auction-only bids are excluded; they are not purchase prices.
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

Local live verification on 2026-12-04 captured six Trade Me listings and stopped
Facebook at its login redirect. Fixture support for Facebook product metadata
does not establish successful authenticated Facebook listing collection. FF-003
must remain incomplete until its full live acceptance is established.
