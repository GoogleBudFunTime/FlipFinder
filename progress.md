# FlipFinder progress

## Session 0 — 2026-12-04 — Initial project scaffolding

- Existing `.git` preserved; branch `main` had no commits. Origin already points
  to `RJDonnison/FlipFinder`; no remote changes requested.
- Completed the requirements interview and inspected the Pitwall reference at
  `../f1`. Architecture and open decisions are recorded in `docs/spec.md`.
- Confirmed personal-first local finances, authorised Playwright scraping,
  GitHub Pages/Actions, NZD-only costs, no travel scoring and Apache-2.0.
- Added uv/Python engine, pnpm/React frontend, required dependencies, strict input
  contracts, SQLite history, honest empty dashboard and daily publication config.
- Added immutable feature ledger, contributor/agent guidance and executable setup.
- Verification: `./init.sh check` passed locked installation, Prettier, ESLint,
  Vitest, TypeScript/Vite build, Ruff lint/format and pytest. Added an explicit
  engine-publication-to-frontend-reader contract check and safe-integer tests.
  Final checks: 3 frontend tests and 12 engine tests passed; repository-path
  production build passed. Browser preview at `/FlipFinder/` loaded the dataset
  with HTTP 200, preserved the home-link base path and had no runtime errors.
- Browser: `/` at 1440×900, 390×844 and 320×844, all three sections, both themes,
  reduced-motion preference, keyboard activation/skip link, delayed loading,
  injected HTTP 503 and successful keyboard retry. No horizontal overflow.
  Screenshots inspected at `/tmp/opencode/flipfinder-{1440,390,320}-{light,dark}.png`
  and `/tmp/opencode/flipfinder-{loading,error}.png`. Only the injected 503 caused
  a console error; StrictMode cleanup intentionally aborts initial dev fetches.
- Fixed the Vite template's ESLint parser mismatch by pinning TypeScript 6.0.x;
  dependency peer checks now pass. Requested libraries installed successfully.
- Feature entries stay false: the initial ledger is an acceptance roadmap, and
  clean-checkout/hosted/live product acceptance is not implied by scaffold checks.
- Next: implement FF-003 authorised adapters after confirming representative
  source URLs, permitted access/session approach, rate limits and page fixtures.
- Hosted persistence/deployment, live scraping and financial logic are not yet
  verified or implemented; relevant feature entries remain false.

## Session 1 — 2026-12-04 — FF-001 reproducible foundation

- Verified `./init.sh check` in a fresh Git worktree at
  `/tmp/opencode/flipfinder-ff001`, starting with no installed dependencies.
- Locked pnpm/uv installation, Prettier, ESLint, TypeScript/Vite build, Ruff
  lint/format, 3 frontend contract tests and 12 engine tests all passed.
- FF-001 now passes every acceptance step. No implementation changes were needed.
- Git SSH remote access works. GitHub CLI authentication is unavailable, so hosted
  workflow inspection/dispatch is currently blocked; pushes can use SSH.
- Next: verify FF-002 in the browser, then continue through the feature ledger.

## Session 2 — 2026-12-04 — FF-002 dashboard acceptance

- Verified all three destinations at 1440×900, 390×844 and 320×844 in light and
  dark themes (18 combinations); no horizontal overflow.
- Verified keyboard skip-to-main, theme switching, reduced-motion preference,
  delayed discovery loading, injected HTTP 503 and successful keyboard retry.
- Inspected screenshots `/tmp/opencode/ff002-{1440,390,320}-{light,dark}.png`;
  loading/error evidence is `/tmp/opencode/ff002-{loading,error}.png`.
- Confirmed no fabricated listings, profit or completed scan date. FF-002 passes;
  financial and achievement destinations remain explicitly planned features.
- No UI implementation changes were needed; the clean-checkout checks from
  FF-001 cover the unchanged code. Only the intentionally injected 503 failed.
- Next: FF-003 live collection needs the permitted URLs, access/session setup,
  rate limits and representative fixtures recorded as unresolved in the spec.
  FF-004 hosted refresh proof also needs authenticated GitHub API access.

## Session 3 — 2026-12-04 — FF-010 local bankroll ledger

- Implemented strict versioned integer-cent transactions, chronological replay,
  cash limits, inventory at acquisition cost, realised profit and duplicate-sale
  prevention. Deposits and withdrawals never become profit.
- Accounting policy: purchase, inbound delivery, repairs/materials and other
  acquisition expenses are capitalised until sale. Fees, outbound delivery and
  other selling expenses reduce proceeds. No appreciation or write-offs implied.
- Local writes validate the whole ledger before storage and preserve data on
  validation/storage failure; changed-tab detection prevents stale overwrites.
- Tests: 10 frontend tests passed (7 ledger edge-case tests), build and ESLint
  passed. Browser completed deposit 300 / purchase 200 / sale 260 / fees 10,
  yielding cash/bankroll 350 and profit 50; reload preserved it. Keyboard
  insufficient-cash submission failed visibly; corrupt storage was not overwritten.
- Browser sizes 1440×900, 390×844, 320×844, both themes, no horizontal overflow.
  Inspected screenshots `/tmp/opencode/ff010-{1440,390,320}-{light,dark}.png`.
- FF-010 acceptance passes. Backup/import and editing are next under FF-011;
  live discovery remains blocked on the previously recorded collection setup.

## Session 4 — 2026-12-04 — FF-011 edits and private backups

- Added purchase/sale platforms, optional original listing links and notes;
  status derives from sale transactions. All dates and expense fields are editable.
  Replaying the whole timeline rejects retroactive insolvency and invalid sale
  dates; edits retain transaction identity/type and cannot double-credit proceeds.
- Ledger format v2 accepts strict v1 migration without invented metadata. The
  storage key stays stable; migration is written only after a successful action.
  Unknown versions, credentials in links and inconsistent backups are rejected.
- Export is a browser-only JSON download. Import previews totals, requires explicit
  replacement, downloads existing data for recovery and validates before writing.
  No finances are added to engine datasets or sent to a server.
- Validation: 12 frontend tests passed; build and ESLint passed. Browser sale edit
  changed profit 50 to 60, purchase edit changed it to 59, without adding records.
  Export/import round trip preserved totals; incompatible import preserved exact
  stored bytes. Purchase edit saved by keyboard; platform/URL/notes persisted.
- Checked both themes at 1440×900, 390×844 and 320×844, no overflow; inspected
  `/tmp/opencode/ff011-{1440,390,320}-{light,dark}.png`. FF-011 passes.
- Next: FF-012 local performance analytics. External collection/hosted blockers
  remain unchanged; account/sync stays deferred under FF-016.

## Session 5 — 2026-12-04 — FF-012 performance analytics

- Extended the authoritative ledger replay with acquisition totals, gross revenue,
  completed count, averages and chronological snapshots. Inventory remains at cost.
  Profit/day divides realised profit by total completed-item holding days, minimum
  one day per item; no completed items gives zero. The definition is visible in UI.
- Added four responsive SVG graphs: bankroll, realised profit, completed flips and
  average profit/day. Dates use elapsed calendar spacing, same-day transactions
  collapse to final balances, losses retain negative scale, and labelled exact
  data tables are keyboard-expandable. Existing transaction history is retained.
- Checks: 13 frontend tests, build and lint passed. Fixtures cover empty history,
  same-day sale, holding-day loss, totals and zero denominator. Browser verified
  four graphs, matching loss table, empty history and keyboard table expansion.
- Both themes checked at 1440×900, 390×844 and 320×844; no overflow or console
  errors. Screenshots `/tmp/opencode/ff012-{1440,390,320}-{light,dark}.png` and
  `/tmp/opencode/ff012-empty.png`; desktop/mobile images inspected. FF-012 passes.
- Next: inspect remaining discovery/valuation dependencies and objective
  achievements; live collection and hosted checks retain their recorded blockers.

## Session 6 — 2026-12-04 — FF-014 objective achievements

- Added all nine named milestones, published exact thresholds, labelled progress,
  locked/unlocked text and first qualifying dates. Counts, net profit, bankroll,
  category, speed, high-return bargain and simple-cleaning evidence come from
  validated ledger results; deposits alone cannot unlock wealth achievements.
- Purchase forms explicitly record category, preparation and actual minutes.
  Missing legacy metadata is unknown, not guessed. V3 backups preserve these
  fields; strict v1/v2 migration remains supported with a stable storage key.
- Unlocks are deterministic unique IDs, recalculated from history. Later losses
  retain an earlier earned milestone; corrections/imports can remove that history
  and therefore revoke the unlock. This behaviour is explained in the interface.
- Checks: 16 frontend tests, build and lint passed, including all-nine thresholds,
  empty/deposit-only locks, full-cost bargain exclusion, repeat evaluation,
  corrected-loss revocation, missing evidence and invalid preparation time.
- Browser verified recording category/cleaning, real local partial progress,
  empty 0/9 and isolated fixture 9/9 with exact dates; no overflow at 1440×900,
  390×844 or 320×844 in either theme. Screenshots
  `/tmp/opencode/ff014-{1440,390,320}-{light,dark}.png` and `ff014-empty.png`.
  Desktop/mobile images inspected. FF-014 passes; no notifications were added.
- Next: private estimate-versus-actual calibration (FF-015), then remaining
  marketplace dependencies and account architecture blockers.

## Session 7 — 2026-12-04 — FF-015 private calibration

- New purchases can optionally record a clearly manual original resale, costs,
  holding-time and effort baseline. Baselines are frozen by the edit boundary;
  actual edits replay outcomes without rewriting the original estimate.
- Added per-item estimate/actual comparisons and five conservative median-error
  advisory summaries. At least five outcomes are required per metric; missing
  actual effort never counts. Adjustments cannot raise resale/profit or lower
  holding-time, preparation or material-cost estimates. No automatic market
  recommendation or verified-sale claim is made from a manual baseline.
- V4 backups retain baselines; strict v1–3 migrations retain existing history.
  All outcome/calibration code consumes browser-local ledger data only. Public
  engine publication has no path to these records, and no upload was added.
- Checks: 19 frontend tests, build and lint passed. Tests cover sparse evidence,
  a large outlier, all five median adjustments, missing effort, immutable baselines,
  actual-cost corrections and JSON round trips. Browser recorded a purchase
  baseline and sale: resale 30→25, profit 20→15, holding 2→1 days, effort 5→10
  minutes, with one-outcome insufficient-evidence states.
- Checked both themes at 1440×900, 390×844 and 320×844; no horizontal overflow.
  Captured `/tmp/opencode/ff015-{1440,390,320}-{light,dark}.png` and inspected
  desktop/mobile panels. FF-015 passes.
- Next: review outstanding marketplace/history dependencies and FF-016's
  explicitly deferred authentication/private-write design.

## Session 8 — 2026-12-04 — FF-006 conservative valuation

- Extended authorised observations with explicit model/specs/condition, practical
  category, known functionality/repair status, dated asking or verified-sale
  evidence. History plus current imports feed exact-match conservative medians.
- Excluded speculative/subjective and unknown-functionality goods. Added 30-day
  freshness, deduplicated evidence IDs, outlier filtering, minimum counts and
  distinct sale/asking discounts/confidence; sparse data yields no estimate.
- Public contract advances to v2 with valuations; reader retains v1 support.
  Defaults and import authority are documented in `docs/valuation.md`. Actual
  public output remains empty/not_configured with no completed live scan.
- Validation: 21 focused Python tests, 20 frontend tests, Ruff, build and lint
  passed. Fixtures cover identity/spec/condition mismatch, stale/future evidence,
  extreme outliers, sparse/duplicate evidence, missing sale proof and excluded
  categories/repairs. Engine-generated v2 JSON is accepted by the frontend reader.
  FF-006 passes; fixture evidence does not establish live adapter compatibility.
- Next: FF-007 full-cost conservative ranking, retaining unknown costs as unknown.

## Session 9 — 2026-12-04 — FF-007 full-cost risk-adjusted ranking

- Added explicit known/unknown cost and work fields. Net and upfront costs stay
  distinct; any unknown applicable cost blocks ranking. Work above ten minutes,
  undocumented effort and stale candidates are excluded. Uplift/material costs
  yield separate incremental profit, or unknown when uplift lacks evidence.
- Selling time uses matching dated verified sales, three-sample minimum and
  conservative 75th-percentile days. Published ordering applies confidence,
  sale/asking evidence saturation and effort penalties to net profit/day. Raw
  economics and adjusted score remain separate, with explanatory rationale.
- Documented all assumptions in `docs/valuation.md`; no fabricated liquidity
  probability and no geography/travel score. Imports still never claim live scans.
- Checks: 24 focused Python tests, 20 frontend tests, Ruff, build and lint passed.
  Tests isolate every cost, unknown/nonzero delivery, confidence, saturation,
  slow/unknown selling time, work limits and location independence. FF-007 passes.
- Next: user-specific cash/exposure preferences and the actionable discovery UI.

## Session 10 — 2026-12-04 — FF-008 cash-safe allocation

- Added local minimum net-profit/profit-day, maximum price and exposure limits.
  Allocation uses full upfront costs, available cash separately from inventory at
  cost and total bankroll, and deterministic score ordering for a cash-safe basket.
- Ordinary exposure is capped at 10%; exceptional 20% requires 10 verified sales,
  <=7-day selling time and >=25% expected net return. Lower user limits always win.
  Basket calculations do not reserve money or make purchases.
- Boundary-validated preferences persist locally; malformed storage is surfaced
  without overwrite. Exposure arithmetic uses exact integer division.
- Checks: 22 frontend tests, build and lint passed. Tests cover cash tied in
  inventory, every preference, full-cost exposure and exceptional qualification.
  Browser fixture changed a 1-item basket to zero by tightening exposure to 5%,
  saved by keyboard and persisted on reload. Both themes at 1440×900, 390×844 and
  320×844 had no overflow; `/tmp/opencode/ff008-*-*.png` inspected. Form control
  styling corrected to reuse ledger tokens. FF-008 passes; next FF-009 actions.

## Session 11 — 2026-12-04 — FF-009 actionable discovery; main integration

- Replaced the discovery placeholder with evidence/cost/work details, prominent
  net profit/day, dates, exact model/specifications, source/location, original
  links, cash/exposure and conservative rationale. Search, category, source,
  confidence, time and exposure filters complement money preferences; eight sort
  modes include profit, price and risk-adjusted profit/day.
- Bought requires an explicit dated actual-cost form. Whole-ledger replay and
  fresh cash/exposure/profit checks prevent overspend and double debit; buying
  creates inventory at actual cost and freezes the available original baseline.
- Private dismiss/review/restore changes no finances. V5 ledger backups include
  dismissals; strict versions 1–4 migrate. Bought URLs remain suppressed privately.
- Checks: 25 frontend tests, build and lint passed. Browser fixture verified
  source filtering, dismissal/reload/restoration, keyboard purchase disclosure
  and actual price correction. Confirming 55+10 acquisition costs moved 65 from
  cash to inventory, preserving 1,000 bankroll. No marketplace purchase was made.
- Both themes checked at 1440×900, 390×844 and 320×844, no overflow. Screenshots
  `/tmp/opencode/ff009-{1440,390,320}-{light,dark}.png` inspected. FF-009 passes.
- Owner requested completed work on main: fast-forwarded/pushed all prior feature
  commits through FF-008 to main. Finish this discovery branch then merge it;
  subsequent implementation uses main, except investigative discovery work.
- Next: FF-005 deduplication/freshness and FF-013 ageing; live collection/hosted
  proof and deferred authentication retain explicit blockers.

## Session 12 — 2026-12-04 — FF-005 identity and availability on main

- Latest source-ID observations handle changed prices and availability. Explicit
  evidence-backed cross-post identity plus matching specifications groups one
  physical item; similar-but-distinct items remain separate. All URLs are aliases.
- Removed verified unavailable asks from public opportunities; unknown availability
  is non-recommendable. Browser freshness independently expires seven-day candidate
  and 30-day comparable evidence, including future-date rejection. Per-source
  partial/imported status is visible without asserting live success.
- Bought/dismissed alias suppression stays private and user-specific; existing
  review/restore and backups apply. Documented input fields and assumptions in
  `docs/availability.md`. Tests cover source revisions, cross-posts, differences,
  unavailable publication, freshness and separate local ledgers.
- Checks: focused Python tests and 26 frontend tests, build and lint; FF-005 passes
  for the authorised-data path. Live adapters remain separately unverified.
- Browser source-status copy checked in both themes at 1440×900, 390×844 and
  320×844 with no overflow; `/tmp/opencode/ff005-*-*.png` screenshots captured
  and mobile dark inspected.
- Owner prioritised working collection Actions and site-visible fetching status;
  next complete that integration and exercise permitted public sources.

## Session 13 — 2026-12-04 — Real collection Actions and visible listings

- Main now runs bounded Playwright collection in the scheduled/manual/push Pages
  workflow, with Chromium installation, public warning annotations and a step
  summary. One search and up to six fixed-price camera details per source, two-second
  navigation spacing; no login, retry, bypass, stealth or authentication export.
- Local real collection verified six explicit NZD/New Zealand Trade Me listings,
  descriptions, source conditions and public image references. Facebook redirected
  to login: collection stopped immediately and published a blocked outcome. Exact
  models, delivery quotes, selling costs and sale-time evidence remain unknown
  where absent; the actual listings are visible without invented recommendations.
- Added per-source attempt/success times, counts, status, run link, reload control
  and fetched-listing evidence disclosures to the dashboard. Failed sources retain
  dated prior history, are excluded from recommendations and cannot advance the
  last fully completed scan. Imports still never assert a completed live scan.
- Checks: 34 Python tests including both-source parser fixtures, access stops,
  failed-source preservation and complete/partial scan timestamps; 27 frontend
  tests, production build, ESLint, Ruff and formatting. Browser verified six real
  links, keyboard disclosure and reload; both themes at 1440×900, 390×844 and
  320×844 without overflow. Screenshots `/tmp/opencode/fetch-{width}-{theme}.png`;
  inspected desktop light/mobile dark. No local financial records were published.
- FF-003 remains false: Facebook live listing collection is blocked, not a passed
  empty scan. Public GitHub REST establishes existing main Pages runs succeeded;
  verify the new collection run/deployed site after this push, then FF-013.

## Session 14 — 2026-12-04 — FF-013 inventory ageing

- Replaced the inventory placeholder rows with original holding/resale estimates,
  elapsed days, recent/approaching/overdue/long-held stages and explicitly advisory
  resale/profit or loss. Thresholds and conservative 10%/20% urgency discounts are
  explained in the interface. All actual acquisition costs and original selling
  expense estimates are included; no unrealised gains enter financial balances.
- Suggestions require fresh source and comparable evidence matched by the exact
  original listing/alias. Missing, stale, failed-source or absent matching evidence
  stays unknown; the UI does not invent matches after the original listing leaves
  coverage. Refresh only reloads public JSON; there are no repricing/sale actions.
- Checks: 30 frontend tests, production build and ESLint. Tests exercise all age
  boundaries, no baseline, freshness/future/unmatched/blocked cases, losses, uplift
  caps, sold-item exclusion and unchanged ledger/public data. Browser fixtures
  showed all four stages and a $NZ60 loss without changing stored records; keyboard
  refresh, 503 feedback and recovery verified. Both themes at 1440×900, 390×844 and
  320×844 without overflow; `/tmp/opencode/ff013-{width}-{theme}.png`, inspected
  desktop light/mobile dark. FF-013 passes.
- Fetching run 47258696498 is installing Chromium on GitHub; continue hosted
  verification and FF-004 persistent-history proof next. FF-003 remains blocked
  for Facebook, and FF-016 is explicitly deferred beyond static hosting.

## Session 15 — 2026-12-04 — hosted fetching and FF-004 recovery

- Hosted Pages run 47258696498 succeeded and deployed five real NZ Trade Me
  listings at 2026-12-04T03:33:41Z. The live public JSON reports Trade Me success
  and Facebook blocked, with attempt times, counts and no false complete-scan
  timestamp. The site is https://googlebudfuntime.github.io/FlipFinder/.
- Added atomic verified history restoration, explicit manual recovery run ID,
  corrupt/missing/expired-artifact failures and documented 90-day retention and
  recovery. Restores validate SQLite integrity, public listing payloads and source
  state; they never overwrite an existing database or turn a download failure into
  an empty history. Public aggregate before/after counts make persistence visible.
- Added a pre-upload public-asset gate rejecting databases, environment files,
  credentials/cookies, local backups and unexpected public-data fields. Only dist
  is deployed; SQLite remains in the separate Actions artifact.
- GitHub's first browser installation took about ten minutes. Pinned the documented
  Ubuntu 24.04 image and its preinstalled Google Chrome for subsequent collections,
  removing the repeated dependency/browser download step.
- Checks: 40 Python tests, 30 frontend tests, build, ESLint, Ruff, full formatting
  and actual dist-publication gate. Recovery tests simulate expiration, missing and
  corrupt files, successful selected-run recovery, wrong branch, first run and
  overwrite protection; a restored database grows from one to two observations.
  Public-history UI fixture checked both themes at 1440×900, 390×844 and 320×844,
  no overflow; screenshots `/tmp/opencode/ff004-{width}-{theme}.png`.
- FF-004 stays false until two hosted refreshes provide retained-observation proof.
  Continue deployment verification. FF-003 is blocked by Facebook authentication;
  FF-016 remains deferred rather than presenting local profiles as accounts.

### Hosted verification follow-up

- Confirmed the deployed site's five original listing links, source success/block
  reports, reload, desktop/mobile/320px reflow and both themes. Live screenshots:
  `/tmp/opencode/hosted-fetch-{width}-{theme}.png` and source-section captures
  `/tmp/opencode/hosted-source-details-{390-dark,1440-light}.png`.
- An obsolete push run remained in browser installation for over ten minutes and
  held the corrected workflow pending. New pushes now supersede obsolete Pages
  publications; incoming daily/manual runs queue. History still restores only
  from completed successful main runs, and the deployed site stays available.
- Added a malformed-artifact test ensuring validation errors fail closed without
  exposing raw payloads in workflow exception output; all seven recovery tests
  pass, alongside Ruff. Await the optimized hosted run before FF-004 completion.

## Session 16 — 2026-12-04 — FF-016 boundary and main-first handoff rules

- Documented the private backend/session/ownership/revision-conflict boundary and
  required real two-user/two-device acceptance for future invited accounts and
  sync. Static Pages and public workflow artifacts cannot supply private writes.
  No backend deployment/identity credentials exist in this repository; no fake
  authentication or public private-data storage was introduced. FF-016 stays false.
- Linked the plan from README and aligned AGENTS.md with the owner's main-first
  workflow and the now-implemented bounded collector. Completed validated feature
  commits are merged on main and pushed; discovery-only branches are historical.
- Documentation formatted and reviewed against the actual local-storage/Pages
  architecture. FF-003 also stays false while Facebook stops at login; hosted
  Trade Me collection and visible listings are already verified. Continue the
  optimized Actions run and final FF-004 persistence proof.

## Session 17 — 2026-12-04 — FF-004 hosted acceptance passed

- Public API confirms successful hosted refresh/deploy runs 47258696498
  (435aba7, 03:34:06Z), 47259291834 (e92287d, 03:46:48Z) and 47260431672
  (54e079f, 03:48:38Z). The deployed publication at 03:48:07Z reports 11 previous
  observations retained and 17 total after six new Trade Me observations: history
  survived consecutive hosted refreshes rather than being rebuilt from zero.
- The hosted restore, runner-browser, real collection, public-only asset gate and
  deployment steps all succeeded. Separate unexpired `engine-history` and
  `github-pages` artifacts exist. Live requests for `history.sqlite`,
  `data/history.sqlite`, `ledger.json`, `.env` and `cookies.json` returned 404.
  Recovery/expiry/corruption/overwrite and payload-redaction tests are recorded in
  Session 15 and its follow-up; retention/recovery is documented.
- Verified the live six-listing source panel and history counts in both themes at
  1440×900, 390×844 and 320×844, without horizontal overflow. Screenshots:
  `/tmp/opencode/hosted-history-{width}-{theme}.png`; inspected mobile dark.
  Facebook remains explicitly blocked and the overall completed-scan time remains
  unknown; no unsuccessful Facebook fetch is reported as a completed scan.
- FF-004 passes. Fourteen of sixteen feature entries now pass. FF-003 remains
  blocked by Facebook's login/access requirement; FF-016 is the documented deferred
  private-backend feature. All completed work is on main; continue final pushed
  workflow verification without changing either blocked feature to true.

## Session 18 — 2026-12-04 — independent fetching and site publication

- Fresh standard Playwright navigation to the documented Facebook Auckland seed
  still redirects to `/login/`. Stopped without bypass/retries. FF-003 stays false;
  authenticated permitted live pages are needed to verify a real Facebook adapter.
- Split Actions into **Fetch data** (engine checks, history restore, collection,
  public dataset/history artifacts) and **Publish site** (verified dataset download,
  frontend checks, build/privacy gate, deployment). Successful main fetches trigger
  publication; UI-only publishing does not scrape or own SQLite history. Both run
  links are visible on the site, with existing per-source reports.
- Migration explicitly restores the old combined workflow's history only before
  the first successful separate fetch. Once fetch history exists, an unavailable
  artifact fails closed. Recovery accepts successful main fetch/legacy collection
  runs; site runs cannot be mistaken for history. Downloaded datasets are isolated,
  validated and atomically copied; missing/untrusted/corrupt artifacts preserve
  existing data.
- Checks: actionlint 1.7.12 validates both workflows; 16 focused artifact/history
  tests, Ruff, frontend build and ESLint pass. Browser checked both run-link URLs
  and wrapping in both themes at 1440×900, 390×844 and 320×844 without overflow;
  screenshots `/tmp/opencode/split-workflows-{width}-{theme}.png`, inspected mobile
  dark. Hosted migration/publication will be verified after pushing this change.

## Session 19 — 2026-12-04 — multi-category collection (FF-017)

- Owner expanded discovery to electronics, clothes, toys, books, furniture and
  related practical goods, and requested fetched-list search/filtering (FF-018).
  Appended acceptance entries for these newly agreed requirements.
- Seven explicit category seeds per source use actual Trade Me category links.
  Collection visits up to 40 fixed-price detail links per first results page,
  deduplicates across categories and exposes discovered/visited/verified counts
  and status. Unknown costs/evidence stay unknown; category labels do not imply
  profitability or exhaustive coverage. Ordinary errors preserve other categories;
  access denial immediately stops all further requests to that source.
- Facebook still needs permitted authenticated access. Explained environment
  secrets vs plaintext variables and manual account verification; no credential
  inputs or login automation added. FF-017 remains pending final live acceptance.
- Added support for the observed legacy Product JSON-LD and newer Trade Me Koru
  layouts. Per-detail parse failures retain other verified items; source login or
  denial still stops. Canonical category paths exclude unrelated sponsored offers
  and speculative collectible paths. Unsupported empty samples are explicit errors.
- Verified 53 engine tests before the final category-diagnostic addition, then all
  nine collector tests including log/Actions-summary coverage. Ruff, actionlint,
  frontend build and ESLint passed. Keyboard-expandable category coverage reflows
  in both themes at 1440x900, 390x844 and 320px without overflow; screenshots
  `/tmp/opencode/categories-{width}-{theme}.png`, inspected mobile dark.
- Initial live expansion verified ordinary clothing beyond cameras and exposed
  unsupported page layouts; a follow-up run validates the corrected DOM parser.
  Split workflows are hosted: Fetch data 47289306555 and chained Publish site
  47289458896 succeeded. The initial site-only run correctly failed before a fetch
  artifact existed, rather than deploying fallback data.

## Session 20 — 2026-12-04 — fetched-list search and filters (FF-018)

- Added immediate client-side search across title, model, description, location
  and specifications; intersecting source/category/availability/freshness/exact
  NZD price filters; recent/price/title sorts; visible result counts and reset.
  Fetched observations remain independently searchable even when profitability
  evidence is incomplete. No dataset or local financial records are written.
- Reused semantic theme tokens, existing 44px/16px ledger form controls and safe
  original-listing disclosures. Invalid decimals/ranges show accessible feedback;
  empty and no-match states remain explicit. No extra dependency or animation.
- Verified 33 frontend tests (including mixed-category search/filter boundaries,
  sorting and input immutability), TypeScript/production build and ESLint. Browser
  assertions covered search, intersecting no-match/counts, source+availability+
  freshness+inclusive exact-price selection, decimal errors and keyboard reset;
  local storage remained byte-for-byte unchanged. Both themes at 1440x900,
  390x844 and 320px had no horizontal overflow. Screenshots:
  `/tmp/opencode/listing-filters-{width}-{theme}.png`, error and no-match variants;
  inspected mobile dark. FF-018 passes.
- FF-017 awaits the corrected live multi-category collection outcome. Facebook
  remains login-blocked; no secret values, saved sessions or private records were
  added to the repository or public dataset.

## Session 21 — 2026-12-04 — multi-category acceptance (FF-017)

- Corrected live collection verified 126 NZ observations: electronics 36,
  computers 2, gaming 2, clothing 40, toys 1, books 19 and furniture 26. Ordinary
  unsupported detail pages were retained as partial category outcomes; Facebook
  stopped at its first login redirect. No overall successful scan was invented.
- Tightened search readiness to await actual category-scoped listing anchors,
  rather than an unrelated sponsored card before results hydrate. A focused live
  computer fetch then discovered 53 fixed-price links and verified two bounded
  computer listings with canonical `/computers/` URLs. Category-path and duplicate
  tests prevent unrelated ads becoming falsely categorised observations.
- Full engine suite: 54 passed; after the readiness correction, all nine collector
  tests and Ruff passed. Frontend: 33 passed, build/lint/format checks passed and
  the public Pages gate passed. Real expanded data rendered with all seven category
  options, 19 book matches and working text search. Existing desktop/mobile/both-
  theme coverage/filter screenshots are retained outside source; additional controls
  screenshot `/tmp/opencode/live-expanded-filter-controls-390.png`.
- FF-017 passes its bounded category-coverage acceptance. This is first-page
  sampling, not every marketplace listing or a profitability guarantee. FF-003
  remains false because permitted authenticated Facebook access/live parsing is
  not established; FF-016 remains explicitly deferred.

## Session 22 — 2026-12-04 — optional private Facebook credentials (FF-003 partial)

- Wired optional `FACEBOOK_EMAIL` / `FACEBOOK_PASSWORD` environment secrets into
  only the trusted Fetch data collection step, using the `marketplace` GitHub
  environment. Neither secret means unchanged public-only collection; incomplete
  configuration stops before login. Publish site never receives these credentials.
- Standard Playwright opens the genuine Facebook login form once, validates the
  origin before entering credentials, waits for navigation and stops on denied
  login, checkpoint/two-factor/challenge or unsupported form. Errors are static
  and redact underlying Playwright context; there is no retry, challenge solving,
  saved cookie/session file, tracing or account-data publication.
- Documented manual account creation/verification, environment secret setup and
  manual fetch verification in `docs/collection.md`. No account/secret values or
  repository settings were provisioned; live authenticated compatibility cannot
  be claimed before owner setup. FF-003 remains false.
- Eight meaningful auth tests verify unset/incomplete secrets, one ordinary login,
  no state export, untrusted origin/403/checkpoint/two-factor stops before filling,
  post-submit verification stop and exception redaction/no retry. Together with nine
  collector tests, 17 passed; Ruff and both workflow actionlint checks passed.

## Session 23 — 2026-12-04 — workflow-rename history migration repair

- Live split-workflow validation exposed a real migration bug: the first separate
  fetch started at zero instead of inheriting the previous 20 observations. Later
  fetching preserved its own five-observation base and published 150 observations,
  but the original artifact is still recoverable and must also be retained.
- Confirmed upstream GitHub CLI implementation: `workflowName` is the workflow's
  current renamed name, while `name` is the historical run name. Restore/publication
  now verify historical run identity, with a regression fixture carrying both names.
- Added atomic, idempotent repair of unmigrated fetch artifacts: validate the legacy
  artifact, merge missing exact observations without dropping new ones, keep newer
  primary source state and record the legacy source run in private SQLite. Future
  fetches skip that expired-artifact dependency once migration is recorded. Corrupt
  recovery fails before the destination exists. No database is committed/deployed.
- Full Python suite: 64 passed, including duplicate-free repair, repeat restore
  without another legacy lookup and corrupt-legacy atomic failure. Ruff passed.
- Temporarily reopened FF-004 until the repaired hosted workflow proves the combined
  history counts. Local acceptance alone is not recorded as completed hosted repair.
- Recovered rows can have later SQLite row IDs but earlier observation times. The
  valuation/deduplication replay now orders history by `observed_at`; a regression
  test proves late-restored old same-day prices cannot override newer observations.

### Session 24 — 2026-12-04 — hosted recovery and expanded-list acceptance

- Fetch data run **47296155264** and its automatically chained Publish site run
  **47298207706** both succeeded for main `76d8bb9`; Checks **47296155255** also
  succeeded. The public artifact gate passed before deployment.
- Hosted history now begins with **308** observations: the preceding separate
  fetch's **288**, plus all **20** recovered legacy observations. This fetch added
  **146**, producing **454** retained observations. The idempotent migration marker
  prevents replaying the repair or depending on that old artifact indefinitely.
  FF-004 is passing again with actual hosted recovery evidence.
- The live site displays **225** deduplicated source observations across cameras,
  electronics, computers, gaming, clothing, toys, books and furniture. The clothing
  filter displays **40 of 225**; keyboard reset restores **225 of 225**. Partial
  Trade Me coverage and the Facebook access stop remain visible. No complete
  two-source scan or guaranteed profitability is claimed.
- Browser verification on the actual deployed site covered both themes at
  1440×900, 390×844 and 320×844, with no horizontal overflow. Screenshots:
  `/tmp/opencode/final-expanded-source-{width}-{theme}.png` and
  `/tmp/opencode/final-expanded-controls-{width}-{theme}.png`. The earlier deployed
  search/filter check also proved local financial records remained byte-identical.
- Verification: all **64** engine tests passed before the final chronological
  replay regression; the subsequent **24** focused history/pipeline/deduplication
  tests and hosted Checks passed. All **33** frontend tests, build, ESLint,
  Prettier, Ruff and workflow actionlint passed during this change set.
- **16 of 18** feature entries pass. FF-003 remains false pending an authorised
  account's actual authenticated Facebook collection; the optional standard
  Playwright sign-in reads `FACEBOOK_EMAIL` and `FACEBOOK_PASSWORD` from environment
  `marketplace`, stops on verification challenges, and exports no session state.
  Account creation, verification and secret provisioning require the owner.
  FF-016 remains the explicitly deferred private backend/account-sync feature.

## Session 25 — 2026-12-04 — owner-reported product gaps and expanded roadmap

- Added eight pending acceptance entries within FF-019–FF-027 for right-side listing
  economics, inventory profit/day, evidence-qualified
  category expansion, approximately 50–100 fresh daily candidates, live comparable
  valuation/selling time, risk-adjusted ranking, dynamic allocation and five new
  objective achievements. Existing entries and acceptance wording are preserved.
- Inspected fetched-list/inventory UI, collection seeds/authentication, valuation,
  ranking, allocation and achievement logic. Recorded specific gaps in
  `docs/spec.md`: missing fetched economics/inventory profit-day, fixed seeds and
  category eligibility, verified-sale-only durations and fixed exposure tiers.
  Existing fixture-tested logic is not proof of usable live recommendations.
- Defined shortlist counts separately from historical/fetched/affordable counts,
  unknown evidence separately from zero, and inventory current profit/day over
  projected total holding days. Proposed five milestones with concrete thresholds
  based only on actual full-cost profitable sales.
- Flagged collection/delivery inconvenience scoring for clarification against the
  existing no-geographic-convenience invariant; monetary costs and visible manual
  location judgement remain required. Owner excluded the Facebook issue during this
  update: removed the draft FF-021 repair entry, left that ID unused and preserved
  FF-003's existing status. Available-source valuation work does not require fixing
  Facebook access.
- Scope: feature-list/specification update only; no application behaviour changed.
  Verification: JSON/schema/unique-ID and original-entry preservation checks plus
  targeted Prettier checks. All eight new entries remain false.
- Next: implement FF-019's visible listing summary, then verify live evidence
  collection and dependent valuation/ranking work against the new acceptance.

## Session 26 — 2026-12-04 — FF-019 visible listing economics

- Added one shared financial summary to fetched listings and cash-eligible
  opportunities: purchase, expected resale, full-cost net profit, selling days and
  prominent net profit/day. Desktop places it beside identity; mobile stacks it
  below. Existing costs, actions and keyboard evidence disclosures remain usable.
- Joined published estimates by both source and listing ID. Comparable sale/asking
  counts, confidence, evidence date and valuation rationale are visible without
  expanding details. Fetched observations are explicitly separate from personalised
  recommendations. No new resale, cost or sale-duration estimates are invented.
- Unknown metrics explain absent valuation, missing costs or sale durations.
  Seven-day listing and 30-day comparable limits reject expired/future evidence;
  blocked, partial and errored sources cannot present current actionable estimates.
  Evidenced zero prices and negative profit remain numeric rather than unknown.
- Checks: all 36 frontend tests passed; after correcting a test-only union-array
  typing issue, production build, ESLint and three focused component tests passed.
  Tests cover source-ID collisions, visible evidence/losses, missing evidence/costs,
  zero, freshness/source failures and input immutability. Formatting checked.
- Browser `/`: verified pointer search/reset and keyboard disclosures/retry; long
  titles, losses, unknowns, opportunity summaries, delayed loading, empty data,
  injected 503 and recovery at 1440x900, 390x844 and 320x844 in both themes. No
  horizontal overflow; private ledger stayed byte-identical. Screenshots:
  `/tmp/opencode/ff019-{width}-{theme}.png` and
  `/tmp/opencode/ff019-{loss,unknown,opportunity,empty,loading,error}-{width}-{theme}.png`.
  Inspected desktop light, mobile dark and 320px unknown panels. Restored the actual
  local dataset after fixtures; no console errors on the restored page.
- FF-019 passes. Saved the owner's existing roadmap in its own documentation commit.
  Next: FF-020 inventory projected economics and model-based evidence matching.
  Live evidence quality remains tracked by FF-024; this UI feature does not prove
  new live valuations or resolve Facebook/private-account blockers.

## Session 27 — 2026-12-04 — FF-020 inventory projected economics

- Inventory now separates actual purchase/all-in cost, frozen original resale/net
  profit/holding days/profit-day and current advisory resale/net profit/profit-day.
  Labels explain elapsed, remaining and projected total holding days. Current
  profit/day includes elapsed days; unknown remaining evidence remains unknown.
- Version 6 local backups add optional exact comparable identity, captured on Bought
  or explicitly editable on purchases. Versions 1–5 migrate in memory; reads and
  evidence refresh never rewrite stored records. Frozen estimates remain immutable.
  Exact model/category/condition/specification matching finds public valuations after
  the original listing disappears; matching never uploads personal records. Lowest
  eligible matched valuation wins deterministically, preserving advisory discounts.
- Verified 38 frontend tests, build, lint, Prettier and diff checks. Added same-day,
  overdue denominator, loss, corrected cost, missing time, disappeared original,
  specification mismatch, private immutability and backup round-trip/migration checks.
  Existing stale/failed evidence, missing baseline and sold-item tests pass.
- Browser `/` → Bankroll & Flip Log: all six combinations of 1440x900, 390x844 and
  320x844 with light/dark themes; no horizontal overflow, keyboard refresh, missing
  baseline and independent model match verified. $NZ32 / 20 total days = $NZ1.60/day,
  original $NZ8/day preserved. Stored ledger remained byte-identical. Screenshots
  `/tmp/opencode/ff020-{width}-{theme}.png`; inspected desktop light and 320px dark.
- FF-020 passes. Next FF-022 evidence-based category qualification; live valuation
  coverage remains limited by public identity/condition/evidence availability.

## Session 29 — 2026-12-04 — FF-022 evidence-qualified practical categories

- Replaced the valuation category allowlist with exact-model/specification/condition
  evidence qualification. New practical categories can qualify; subjective/art/decor,
  luxury, collectibles/speculation, nonfunctional and specialist-repair descriptions
  remain excluded. Cheap/quick policy is documented: at most $NZ500 purchase/resale,
  at most 30 supported selling days and ten documented work minutes. Sparse, unknown
  or asking-only evidence without supported duration is not actionable qualification.
- Published qualification flags/reasons, visible outside listing disclosures, and
  prevented unqualified records from ranking. Expanded bounded seeds to all eleven
  requested practical groups, retaining clothing/toys/books; ten details/category,
  140/source, two-second spacing and existing source-wide access stops.
- Live one-detail-per-category smoke probe visited all fourteen Trade Me seeds:
  twelve distinct NZ observations retained; toys had an unsupported detail; books'
  first link was already visited. Facebook stopped at login. Actual observations
  lack explicit identity/functionality/duration evidence: zero qualified, zero
  invented recommendations. Local evidence `/tmp/opencode/ff022-live.json`, exported
  reader-compatible dataset `/tmp/opencode/ff022-dataset.json`. This reduced-budget
  probe is not a full daily collection or completed two-source scan.
- Checks: 64 engine tests initially passed; two seven-category expectations were
  updated to the new fourteen-category acceptance and focused tests passed. New
  office-equipment, unsuitable in-category, unknown, sparse, costly/slow/work-limit
  cases pass. Ruff check/format, 38 frontend tests, build, lint and formatting pass.
  Browser loaded the actual live exported dataset, verified coverage and exclusion
  reasons at 1440x900, 390x844 and 320x844 in both themes; no overflow. Screenshots
  `/tmp/opencode/ff022-{coverage,reasons}-{width}-{theme}.png`, inspected desktop
  coverage and 320px unknown/reasons. FF-022 passes.
- Next FF-023. Hosted inspection/manual dispatch is blocked by unauthenticated
  GitHub CLI (`gh auth login` required); SSH pushes work. Consecutive hosted daily
  verification and actual deployed usable valuations remain unproven, not passing.

## Session 28 — 2026-12-04 — flip magnifier logo

- Replaced the header's Lucide `ArrowUpRight` with a new `FlipLogo` component
  (magnifying glass with two opposing flip arrows in the lens, `currentColor`) and
  redrew `frontend/public/favicon.svg` as the same glyph in white on the `#087c5b`
  tile. Branding only; no feature entries or data contracts changed.
- Verification: typecheck, ESLint, Prettier, build and all **33** frontend tests
  passed. The favicon was rendered at 256px and 32px and the glyph stays legible.
  Browser screenshots at 1440×900, 390×844 and 320px were not taken in this session.

## Session 30 — 2026-12-04 — FF-027 five objective achievements

- Added Jack of All Trades, Console Yourself, Power Trip, Back in the Bank and
  Five for Five with exact rules, progress and first qualifying dates. Preserved
  all nine existing IDs. Full actual acquisition/selling costs determine profit;
  break-even/loss resets the consecutive-sale streak, same-day ties use recorded
  order, and later losses do not erase an already earned milestone. Corrections
  and replacement/import still recalculate and can revoke it.
- Purchase categories now cover eleven practical groups; breadth requires explicit
  functional-goods confirmation and excludes Other/unknown. No title inference or
  retroactive functionality assumption. Public confirmed qualification can populate
  new purchases; manual purchases/edits use labelled category and confirmation.
- Local backup version 7 migrates versions 1–6, retaining records and frozen
  estimates, without assigning missing category/functionality evidence. Kept the
  stable browser storage key; updated backup copy. Older app versions cannot read
  version-7 exports, so use the current reader when restoring these backups.
- Checks: 40 tests passed initially; the new all-in boundary fixture needed enough
  deposited cash before its $NZ500.01 acquisition total. Corrected the fixture;
  all six achievement tests pass, production build and lint pass. Coverage includes
  exact $NZ100/seven-day boundaries, costs, missing legacy categories, repeat
  evaluation, stable same-day ordering, resets, corrections and backup round trips.
- Browser verified all fourteen unlocked/locked states, keyboard navigation and
  functionality confirmation, actual tools purchase persistence, and all six
  1440x900/390x844/320x844 light/dark layouts without overflow. Reused the existing
  compact checkbox layout after visual inspection. Screenshots
  `/tmp/opencode/ff027-{achievements,category}-{width}-{theme}.png` and locked
  `/tmp/opencode/ff027-locked-320.png`; inspected desktop milestones and mobile form.
  Browser-only test records cleared. FF-027 passes. Next FF-026 allocation, with
  FF-023–025 live/hosted dependencies still recorded as unfinished.

## Session 31 — 2026-12-04 — FF-026 dynamic personal allocation

- Replaced fixed 10/20 tiers with one shared suggestion/purchase policy based on
  verified/asking evidence support, confidence, conservative selling time, net
  return, daily return relative to bankroll and capital required. Policy weights
  are explicitly heuristics, not measured sale probabilities. Formula and limits
  are documented in `docs/allocation.md`.
- Maximum allocation is cash-limited and cent-floored below the user's hard
  percentage ceiling. Actual cost/exposure remains separate. Personalised default
  ordering penalises capital concentration; exclusions explain evidence, private
  suppression, cash, exposure and profit/price failures. Confirmation recalculates
  using actual costs/current finances and rejects newly expired evidence.
- Checks: 43 of 44 frontend tests passed initially; the new low-confidence boundary
  case exactly equalled its 6% ceiling, so corrected that test input to exceed the
  ceiling by one cent. All four focused discovery tests then passed; production
  build and ESLint passed. Allocation tests cover ordinary/exceptional/slow/low
  confidence, unknown time, losses, percentage rounding, tied inventory/zero cash,
  full upfront costs, 20-item aggregate basket and capital-weighted ordering.
- Browser `/`: ordinary, exceptional, low-confidence and excluded slow fixtures;
  keyboard limits save, reload persistence, category/confidence/time filters and
  unchanged private ledger verified. Checked 1440x900, 390x844 and 320x844, both
  themes, no overflow. Screenshots `/tmp/opencode/ff026-{limits,opportunity}-{width}-{theme}.png`;
  inspected desktop limits and 320px dark opportunity. Restored actual dataset and
  cleared fixture records/preferences; zero console errors. FF-026 passes.
- Next: FF-023 daily yield accounting/shortlisting. FF-024/025 still need genuine
  live comparable/time evidence and deployed verification; GitHub CLI auth remains
  unavailable for hosted private artifact checks.

## Session 32 — 2026-12-05 — FF-023 daily yield and shortlist accounting

- Added optional backward-compatible public `discovery_summary`: this attempt's
  discovered links, verified asking records, deduplicated candidates, fresh active,
  resale-valued, evidence-qualified, rankable and best-100 shortlist counts, category
  distribution and exclusion reasons. Retained history never inflates daily yield;
  imports/rebuilds do not become live scans. Public reader and publication allowlist
  updated together. No personal finance leaves the browser.
- Shortlist uses descending published adjusted score, then marketplace and ID;
  browser recommendations enforce its source-qualified membership before current
  personal limits. Cash-eligible/basket counts remain visible after feedback.
  Collection UI explains target/shortfall without filling quotas with weak evidence.
  Existing 14-category/140-detail per-source budget remains unchanged.
- Checks: all 69 engine tests; 44 frontend tests before adding two new reader/
  allocation checks, then all 12 focused reader/allocation tests; Ruff, TypeScript,
  production build, ESLint and formatting passed. Tests include duplicates/cross-
  posts, repeat publication, stale/unknown/unavailable observations, rebuilds,
  blocked/partial sources, deterministic 105-to-100 selection and retained-history
  suppression. Exported an isolated three-category fixture through the real Python
  publisher into the real frontend reader: exactly 100 cash-eligible items.
- Browser `/`: six width/theme combinations (1440x900, 390x844, 320x844), keyboard
  yield disclosure, category filtering, no overflow; screenshots
  `/tmp/opencode/ff023-yield-{width}-{theme}.png`, inspected desktop light and 320px
  dark. Removed fixture ledger/routes and restored real data; zero console errors.
- Public hosted JSON HTTP 200: generated 2026-12-04T18:16:58Z, 295 retained listings,
  zero models, zero valuations/ranks. Latest Trade Me attempt partial with 76 new
  records across 14 categories; Facebook blocked with zero. This is real hosted
  evidence of the identity/evidence shortfall, not 295 daily qualified candidates.
- FF-023 remains false: its accounting/shortlist implementation is verified, but
  consecutive hosted daily publications and actual evidence-qualified mixed-market
  yield are not. Continue with FF-024's comparable-evidence gaps before revisiting
  the dependent live ranking acceptance in FF-025.

## Session 33 — 2026-12-05 — FF-024 comparable provenance and time limits

- Published exact-match comparable IDs, public URLs, actual asking/sold prices,
  observation/listed/sold dates and separate price-retention/duration-support flags.
  Source counts include outliers; retained-price basis and counts remain separate.
  A discarded newer outlier can no longer refresh an older retained estimate date.
- Selling-time explanation exposes the retained dated-sale sample, conservative
  75th percentile, same-day minimum and bounded active asking competition. Missing
  dated sales remain unknown; listing age/disappearance never proves a sale. No
  market-wide popularity, saturation or sale probability is invented.
- Verified-sale history remains available to valuations but no longer appears as
  active fetched asking stock. Optional reader fields preserve older publications.
  Public comparable links are validated at the reader boundary and keyboard-native
  disclosure keeps their provenance inspectable.
- Checks: 30 focused engine valuation/ranking/summary/publication tests passed,
  including source-ID deduplication, cross-source/outlier provenance, invalid/same-
  day durations, asking-only unknown time and sold-evidence/listing separation.
  Ten focused frontend reader/component tests, production build, ESLint, Ruff and
  formatting passed. Real Python publications with 105 asking candidates/37 exact
  comparables and six asking-only records loaded in the frontend.
- Browser `/`: keyboard comparable disclosure, source/basis/date labels, known and
  unknown durations at 1440x900, 390x844 and 320x844, both themes, no overflow.
  Screenshots `/tmp/opencode/ff024-{sources,unknown}-{width}-{theme}.png`; inspected
  320px dark sources and desktop light unknowns. Restored actual data; console clean.
- Bounded live check: Trade Me listing 5788807519 returned HTTP 200; Product metadata
  had no model/brand/specifications and no explicit model label. Existing hosted
  records likewise lack exact identities. This does not establish a live comparable
  search or calibrated asking-only turnover estimate. FF-024 stays false: genuine
  model-aware live comparable collection, defensible broader demand/time modelling
  and deployed non-null estimates remain required. Next: FF-025 ranking refinements.

## Session 34 — 2026-12-05 — FF-025 conservative ordering and remaining blockers

- Extended the existing full-cost/day score with retained dated-sale support and
  capital-return weights. Equal-net/day candidates needing more upfront cash rank
  lower; discarded outliers cannot inflate retained sale support. Confidence,
  bounded exact-match competition, conservative duration and documented work stay
  explicit. Integer arithmetic floors once; zero/loss net stays numeric with zero
  ordering score, while unknown costs/time/unsupported confidence remain excluded.
- Published rationale separates raw net/day from the ordering score and exposes
  each weight. These are conservative heuristics, not a calibrated probability,
  monetary expectation or realised profit. No extra inconvenience or travel term
  was added. Updated the formula in `docs/valuation.md`.
- Checks: all 73 engine tests and all 47 frontend tests passed, plus Ruff and
  repository Prettier checks. New ranking tests cover high-headline/thin-evidence
  reversal, lower capital efficiency, dated-sample strength, discarded outliers,
  explicit zero/loss/free acquisition, integer limits and unsupported confidence.
  Prior production build/ESLint passed; no frontend source changed in this slice.
- Exported the updated real Python fixture into the frontend: raw net/day 1,142
  cents remained distinct from heuristic score 14; best-100 membership and personal
  allocation yielded 100 eligible fixture records. Keyboard disclosure, unchanged
  private ledger and 1440x900/390x844/320x844 in both themes verified; screenshots
  `/tmp/opencode/ff025-ranking-{width}-{theme}.png`, desktop light/320px dark inspected.
  Restored actual data/private state; zero console errors.
- FF-025 remains false: the conservative ranking implementation is checked, but
  genuine live fetch-to-comparables/time-to-deployed-ranking acceptance depends on
  FF-024's missing evidence. Fixtures/imports are not live compatibility proof.
- Ledger reconciliation: 21 of 26 features pass. Remaining FF-003 is blocked by
  Facebook login/access; FF-016 is the explicitly deferred private backend/accounts
  architecture; FF-023 needs genuine qualified daily yield and consecutive hosted
  run evidence; FF-024 needs exact public identities/comparables and defensible
  duration/demand evidence; FF-025 needs that live end-to-end proof. Local GitHub CLI
  authentication is unavailable for hosted private artifact inspection. All feasible
  scoped changes above are committed/pushed separately; do not mark these five
  complete or invent market evidence to exhaust the feature list.

## Session 35 — 2026-12-05 — FF-028 resumable catalogue discovery

- Owner approved catalogue-to-profit scope: all Trade Me Marketplace product
  branches, excluding Motors/property/jobs/services, then evidence/profit filtering.
  Recorded scope in specification/instructions and added FF-028 without changing
  existing acceptance steps. Developer-site guidance does not support assuming a
  buyer-side/personal price-monitoring API account; used authorised public pages.
- Trade Me now persists deduplicated category/page/detail tasks in the private
  history SQLite artifact. It discovers root/descendant categories and observed
  next links, including legacy category redirects and case-sensitive pagination.
  Tracking parameters are removed from detail URLs; unrelated routes/queries and
  credentials are rejected. Budgets: 12 pages, 80 details, 18 minutes checked between
  navigations; unseen work and seven-day refreshes share capacity. Denials stop.
- Publication includes optional cumulative category/page/detail pending/inspected/
  failed counts. Dashboard distinguishes these from daily fresh yield and completed
  scans. Unsupported auctions/prices remain unsupported, not fabricated purchases.
- Checks: 75 engine tests passed before final live-format corrections; focused queue
  tests passed afterward, Ruff passed. Seven reader tests, build and ESLint passed.
  Queue tests cover restart, deduplication, refresh, scope/malformed URL rejection,
  observed pagination, partial failure and denial stops. Existing source tests pass.
- Initial live probe exposed legacy redirects/tracking links; corrected handling
  from inspected public markup. Fresh isolated probe: 64 category paths, three
  inspected pages, 63 pending pages, four attempted details (one supported, three
  unsupported), 116 pending details. Real output loaded in the reader; scan timestamp
  remained null. This is frontier discovery, not proof of an entire catalogue sweep.
- Browser `/`: coverage at 1440x900, 390x844 and 320x844, both themes; no overflow,
  keyboard coverage disclosure and zero console errors. Screenshots
  `/tmp/opencode/ff028-coverage-{width}-{theme}.png`, 320px dark inspected. Restored
  actual dataset; no private profile writes. FF-028 passes its incremental-coverage
  acceptance. Next: identities/targeted comparables and independent net-profit views.

## Session 36 — 2026-12-05 — FF-029 independent net-profit assessment

- Net profit and upfront cash now calculate from fresh supported resale and all
  six monetary costs before selling-time/work/recommendation qualification. Missing
  time leaves profit/day and ordering unknown without erasing net profit. Unknown
  monetary costs remain unknown; zero and loss results stay numeric.
- Added catalogue assessment counts, positive/loss/needs-checks/unassessed filters,
  minimum NZD net profit, whole-percentage acquisition return and deterministic
  profit ordering. Source-ID maps replace repeated per-row valuation lookups;
  fetched results paginate 50 at a time. No private finances change while filtering.
- Partial catalogue breadth no longer globally invalidates individually verified
  fresh observations in listing/inventory/allocation/yield views. Blocked/error
  sources remain rejected; incomplete scans still never claim completion.
- Checks: nine focused engine ranking/yield tests passed; all 50 frontend tests,
  TypeScript/Vite production build, ESLint, Ruff and targeted formatting passed.
  Tests cover supported net with unknown time/work, losses/unknown costs, source-ID
  joins, partial versus blocked collection, stale evidence, exact profit/return
  boundaries, deterministic ordering and input immutability.
- Real Python fixture published 61 asking observations: five positive full-cost net
  estimates, 54 losses, one unknown-cost record and one unassessed identity, all with
  unknown duration. Browser verified $NZ70 net separately from unknown profit/day,
  exact $NZ70/700% boundaries, empty/invalid filters, keyboard reset and pagination,
  and unchanged private ledger. Checked 1440x900, 390x844 and 320x844, both themes,
  no overflow. Screenshots `/tmp/opencode/ff029-{filters,positive}-{width}-{theme}.png`
  plus `ff029-error-320.png`; desktop filters/320px dark result inspected. Restored
  actual data; zero console errors. FF-029 passes; fixtures are not live profits.
- Next: source-backed identities and bounded targeted comparable acquisition (FF-024).

## Session 37 — 2026-12-05 — FF-030 source identities and targeted comparables

- Added deterministic source-backed identities from structured/labelled models and
  documented camera, phone and console title families. Explicit condition, capacity,
  edition and bundle text remain separate. Accessory titles, incompatible variants,
  negated working/condition statements and intermittent faults cannot silently become
  working-product matches. Unsupported products remain unassessed.
- Added an attribute-only comparison path for explicitly described furniture type,
  material and width/height/depth. Missing/mismatched dimensions do not match; no
  model number is invented. Unknown working/repair status permits indicative pricing
  but cannot satisfy the stricter purchase qualification. Known faulty/specialist or
  subjective goods remain excluded. No costs, work or selling duration are inferred.
- Collection now performs up to four distinct public identity searches, five new
  detail inspections each, with a four-minute stage budget. Actual detail identity,
  category, condition/specifications and availability must match; candidate/duplicate
  source IDs are excluded. Query URLs/counts and insufficient/error/blocked outcomes
  are published. These are asking observations, never fabricated verified sales.
- Pending public identities and dated search outcomes persist in the private SQLite
  artifact. Unsearched work survives different subsequent catalogue batches; seven-
  day cached outcomes consume no new discovery/visit counts, expired queries refresh,
  and cached/live denials stop the search stage without changing identities to retry.
- Checks: all 79 engine and 50 frontend tests passed, production build, ESLint, Ruff
  lint/format and targeted Prettier checks passed. Tests cover source extraction,
  false-positive accessories/faults/negations, attributes, exact matching, duplicate
  IDs, four-query/five-detail bounds, persisted pending work, cache refresh and denial
  stops. Existing publication/history/valuation/ranking tests remain passing.
- Bounded live probe retained two Canon identities. The $NZ399 camera describes
  intermittent flash/error faults and remains excluded; the $NZ699 camera has a
  different recorded lens bundle and unknown working status. The actual model query
  discovered two links, inspected one new detail and found zero exact matches; a
  repeat correctly reported its dated cache with zero new requests/observations.
  No resale/profit or completed scan was invented.
- Loaded the real Python probe publication in the frontend; keyboard source coverage
  and identity disclosures, 1440x900/390x844/320x844 in both themes, no overflow or
  private-ledger changes. Screenshots `/tmp/opencode/ff030-{search,listings}-{width}-{theme}.png`;
  inspected desktop search and 320px dark layout. Restored actual data; console clean.
- FF-030 passes its bounded identity/search acceptance. FF-024/023/025 remain false:
  broad category-specific valuation support, genuinely sufficient live comparable
  samples/full costs, defensible duration and consecutive hosted daily/deployed
  outcomes still require evidence. The catalogue frontier now covers discoverable
  Marketplace branches incrementally; this is not a completed entire-market sweep.

## Session 38 — 2026-12-05 — Live console identity cross-check

- A second bounded product-family probe found Nintendo source hardware model
  `HEG-001` alongside the explicit title `NINTENDO SWITCH HEG-001 (OLED)`. Normalised
  that source-backed alias consistently with Nintendo Switch OLED; preserved OLED
  versus standard Switch and special-edition distinctions. No hardware identity is
  inferred without the corresponding title evidence. Added regression assertions.
- Real fixed-price observations retained $NZ299 and $NZ579 console listings. One
  public OLED query discovered 59 links, inspected five new details and retained
  zero exact condition/specification matches. Published unknown resale/net/time and
  null completed-scan state correctly; search-result volume was not treated as
  achieved resale evidence or profit. Earlier query `HEG-001` had four discovered
  links/three inspections and zero matches; its outcome remains dated in the cache.
- Seventeen focused identity/valuation tests and Ruff lint/format passed after the
  alias correction; the preceding full 79-engine/50-frontend/build/ESLint checks
  remain recorded above. Python probe publication loaded in the actual reader;
  keyboard identity disclosure and unchanged private ledger checked. Verified
  1440x900, 390x844 and 320x844 in both themes with no overflow, screenshots
  `/tmp/opencode/ff030-console-{width}-{theme}.png`, 320px dark inspected. Restored
  actual data, zero local console errors. Third-party errors on Trade Me are not
  local dashboard errors.
- Remaining rollout limits are explicit: the queue is not a completed whole-market
  sweep; current identity schemas do not yet assess every product type; these live
  samples do not establish enough matched resale evidence, complete costs, selling
  time or a genuine profitable purchase. FF-023/024/025 stay false. Broader pricing
  support and hosted daily/deployment evidence must not be claimed from fixtures.
