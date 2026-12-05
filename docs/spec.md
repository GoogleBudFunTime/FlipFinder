# FlipFinder product specification

## Goals and audience

Personal-first discovery for a New Zealand second-hand flipper. Eventually support
invited users with shared discovery and strictly private individual finances.
Maximise realistic, repeatable expected net profit/day while limiting exposure,
selling delays and unsold inventory. Users inspect the site once daily.

## Non-goals

No AI integration, notifications, email, other marketplaces, general marketplace
hosting, speculative collectibles, subjective artwork or luxury authentication.
No complex/electrical repairs or specialist mechanical work. No automatic buying,
selling or price changes. No travel/distance calculations or convenience penalties.

## Interview decisions (2026-12-04)

- Personal-first release; financial data stays browser-local with export/import
  backup. Invitations, login and cross-device financial sync are deferred.
- Owner confirms authorisation to scrape Facebook Marketplace and Trade Me using
  Playwright. Implement against permitted pages without bypassing challenges.
- GitHub Actions daily fetch/deploy; GitHub Pages hosts public static JSON and UI.
- Follow the separate refresh/publication pattern from `../f1` (Pitwall).
- SQLite history persists via last successful run's artifact, with 90-day retention;
  fail on missing expected history and document manual backup/recovery.
- Strict TypeScript, ESLint/Prettier, Ruff/pytest, short feature branches and
  Conventional Commits. Apache-2.0. No copyright holder was supplied.
- Node 24 follows Pitwall's current workflow; Python baseline is 3.12.

## Architecture

Independent `engine/` and `frontend/` directories in a uv/pnpm monorepo.
Python collects public listings, validates them with Pydantic, preserves historical
observations in SQLite, matches comparable items with RapidFuzz/Pandas and exports
versioned JSON. React validates the JSON boundary and computes user-personalised
eligibility/ranking locally. No dedicated server or external hosting services.
Private browser financial records must never flow into public builds, engine
history, workflow logs or datasets. Only public evidence can inform shared models.
Playwright Stealth is installed per stack request; anti-bot evasion is not enabled.

Current scaffold imports a strict JSON listing array, persists observation history
and exports it atomically. It does not scrape, value or recommend purchases yet.
Publication time and successful live scan time are separate; imports never advance
the latter. Contracts currently contain only the initial listing fields and will
be extended alongside acceptance tests as discovery is implemented.

## Priority 1: daily discovery and conservative ranking

- Scan only NZ Facebook Marketplace and Trade Me once daily. Show source health,
  last successful scan, partial failures and stale data honestly. Stop on denial,
  challenge or unavailable permission; use authorised exports or approved APIs.
- Capture title, description, model, specifications, condition, price, images,
  location, URL, source date and pickup/delivery availability/cost where available.
- Deduplicate cross-postings using source identity and conservative similarity.
  Preserve user dismissals and purchases; remove verified unavailable listings.
- Discover practical functional goods across electronics, cameras, computers,
  gaming, bicycles, furniture, appliances, tools, sports, garden, musical equipment
  and new categories meeting market-evidence criteria. Exclude subjective markets.
- Prefer ready-to-sell items or at most approximately 10 minutes' simple cleaning,
  tightening, accessories or cosmetic work. Record required work, time, parts cost,
  value improvement and incremental profit; penalise uncertain functionality.
- Use comparable models/condition and conservative median evidence. Exclude bad
  matches and outliers. Original asking price is not resale proof. Distinguish
  verified sales from active asking prices; show evidence count and confidence.
- Estimate conservative selling time from demand, popularity, saturation,
  competition, condition and competitive pricing. Insufficient evidence means low
  confidence or exclusion. Never invent historical sales or demand metrics.
- Expected net profit = resale - purchase - purchase delivery - selling delivery
  - fees - repair costs - other expenses. Never assume unknown delivery is free.
- Expected profit/day = expected net profit / estimated selling days (> 0).
  Apply confidence, sale likelihood, exposure, effort and saturation penalties so
  uncertain theoretical returns cannot dominate the list.
- Display location for manual judgement. Prefer pickup as a general listing
  characteristic; Trade Me shipping is acceptable. No travel-related score terms.
- Dynamic allocation: small exposure for ordinary/risky items, larger only for
  exceptional well-supported returns, bounded by user max single-item percentage.
  Eligibility must check available cash against full upfront cost, not bankroll.
- Filters: minimum profit, profit/day, max purchase price, category, marketplace,
  time to sell, exposure and confidence. Recompute per user's preferences/cash.

### FlipFind List

Main page: rank, photo, product/model, source, purchase/resale estimates, net profit,
**profit/day most prominent**, days to sell, available-cash percentage, confidence,
delivery costs, work requirements, evidence count, rationale and source link.
Sort/filter efficiently. Bought confirms actual cost, creates inventory and debits
cash. Dismiss hides without financial effects; dismissed items are reviewable.

## Priority 2: purchase and bankroll ledger

Display total bankroll, available cash, capital at cost in inventory, cumulative
realised profit, deposits and withdrawals prominently. Store money as integer NZD
cents, not floating-point dollars. Never count estimated profits as realised.

- Purchase converts cash to inventory cost basis; it does not erase bankroll.
- Deposits and withdrawals change cash/bankroll, never flipping profit.
- Sale converts inventory back to cash, net of selling costs; realise profit once.
- Explicitly record purchase, inbound delivery, repairs, other expenses, sale fees
  and outbound delivery without double-counting. Expense capitalisation policy
  must be settled before ledger implementation.
- Example: deposit $NZ300; buy $NZ200 → cash $NZ100, inventory $NZ200, bankroll
  $NZ300. Sell $NZ260 less $NZ10 costs → cash/bankroll $NZ350, realised profit $NZ50.
- Never permit unaffordable purchase/withdrawal; edits must consistently recompute
  downstream balances, avoid double credits and preserve transaction history.
- Export/import backup must validate version/schema and recover without data loss.

## Priority 3: sales, analytics and inventory ageing

Editable item log: name, purchase date/price/source/URL, delivery/repair/other costs,
sale price/date/platform, notes, status and original estimates. Record actual days
held, repair time, realised net profit and estimated-vs-actual results.
Show total purchases, revenue, completed flips, mean profit/flip, mean profit/day,
mean selling time and inventory count. Define denominators and zero/same-day cases.
Graphs: bankroll, cumulative realised profit, completed flips and average profit/day
over time, plus complete transaction history.

Ageing bands: recent, approaching expected sale time, overdue, long-term unsold.
For overdue inventory show original resale, freshly evidenced competitive resale,
suggested revised price, profit/loss at that price and days held. Explain when a
price reduction can release cash. Suggestions never alter external listings.

## Priority 4: achievements

Unlock automatically from real results; show locked state, progress and unlock date.
Cover first/number of flips, realised profit, bankroll, categories, fast sales,
high-margin flips, minor cleaning/repair wins and unusual bargains.
Names: First Blood, Marketplace Menace, The Money Printer, Camera Roll, Wheel Deal,
Speed Demon, Dumpster Diver, The Lowball Legend and Financial Menace. Define objective
thresholds and prevent duplicate unlocks; decide how later ledger edits affect them.

## Priority 5: calibration and invited users

Record estimate-vs-actual resale/time/profit/repair effort for conservative future
calibration without AI. Local results stay private; sharing requires an explicit
privacy design. Future users share discovery but never inventories, money,
achievements, settings or transactions. A static local profile is not authentication.

## Design and quality

Linear/Vercel-inspired premium dashboard with one semantic token system, dark/light
themes, concise reusable components and minimal purposeful reduced-motion-safe
animation. Desktop-first information density with mobile reflow. Target WCAG 2.2 AA:
semantic controls, keyboard access, visible focus, labelled forms, readable contrast,
non-colour status and helpful loading/empty/error/success states.

## Verification and definition of done

Locked setup works via `./init.sh`; `./init.sh check` passes formatting, lint,
Vitest, Python tests and production build. Verify Python export → frontend reader
compatibility, SQLite persistence, invalid-input rejection and truthful scan state.
Financial tests cover the $NZ300 example, fees, delivery, edits, withdrawals,
insufficient cash and isolation. Ranking tests cover poor confidence, sparse
comparables, unknown shipping, outliers, duplicates and no travel penalties.
Browser smoke check at 1440×900, 390×844 and 320px: navigation, focus, retry,
themes, overflow and main flow when implemented. Do not claim live or hosted
verification based on local mocks/builds. Feature entries pass only with evidence.

## Open questions before affected features

### Catalogue-to-profit expansion (owner approved 2026-12-05)

Trade Me discovery now targets the entire Marketplace category hierarchy rather
than fourteen chosen seeds. Motors, property, jobs and services are outside this
scope. FF-028 tracks resumable, bounded category/page/detail coverage; coverage is
incremental and must be measured, not called a complete daily crawl. Existing
Facebook access limits remain independent.

FF-024 must extract source-backed identities/condition, search and cache matching
public comparables deliberately, and retain unknowns for unsupported product
families. FF-025 must calculate full-cost net profit independently of selling time;
unknown duration prevents profit/day ranking, not an otherwise supported net
estimate. Catalogue filters expose assessed positive/negative profits and missing
checks separately from personally affordable, time-supported recommendations.
Do not substitute a guessed shipping/fee/repair cost or sale duration to populate
the view. Broad collection does not relax suitability or private-finance boundaries.

### Owner-reported gaps and follow-up acceptance (2026-12-04)

The owner reports that the live discovery experience does not yet deliver usable
financial summaries or broad evidence-backed daily
recommendations. Existing passed entries describe earlier acceptance scope; they
do not establish these expanded end-to-end requirements. FF-019–FF-027 track the
follow-up work separately and remain unverified. The owner subsequently excluded
the Facebook issue from this work; FF-003 retains its existing status and no new
Facebook repair entry is added. FF-021 is unused.

- **Listing economics (FF-019):** `FetchedListings.tsx` currently puts purchase
  price in the metadata line and ranking reasons inside a disclosure. Add a
  right-side desktop summary for purchase, conservative resale, expected net
  profit, selling days and prominent profit/day; stack it on mobile. Unknown
  evidence needs visible reasons rather than zero-valued estimates.
- **Inventory economics (FF-020):** inventory currently shows acquisition cost,
  original holding/resale estimates and advisory profit, but no projected
  profit/day or remaining-time estimate. Keep original and current projections
  distinct; current profit/day uses total projected holding days, including time
  already elapsed. Fresh model evidence must remain usable after the original
  listing disappears, without uploading private records.
- **Category breadth (FF-022):** collection has seven fixed category seeds and
  valuation has a fixed practical-category allowlist. Prioritise all eleven
  practical-goods groups in Priority 1 and qualify additional categories by market
  evidence. Broad category membership alone does not qualify subjective,
  speculative, non-functional or specialist-repair goods.
- **Daily volume (FF-023):** target approximately 50–100 fresh distinct functional
  candidates per daily shortlist. Report fetched, valued, rankable and personally
  affordable counts separately. Historical volume is not daily discovery, and a
  numerical target cannot override suitability, evidence or access limits.
- **Live valuation/time (FF-024):** current valuation requires exact identities,
  specifications and condition; selling days require at least three dated verified
  sales. Missing live identity/cost/sale evidence prevents usable recommendations.
  Collect suitable comparisons from available authorised sources and define conservative evidence-based
  asking-market time estimates where supportable; unavailable evidence stays
  unknown. Verify actual deployed outcomes as well as fixture calculations.
- **Ranking and allocation (FF-025–FF-026):** current score uses confidence,
  sale/asking evidence mix and effort; allocation now varies with evidence support,
  selling time, net/daily return and capital required (see `allocation.md`), up to
  20% with lower user limits enforced. Extend evidence-based market and capital-efficiency
  factors, explain allocation amounts and keep user cash/exposure hard limits.
  Preserve minimum-profit/profit-day/price preferences and recompute per user.
- **Additional achievements (FF-027):** add Jack of All Trades, Console Yourself,
  Power Trip, Back in the Bank and Five for Five with exact actual-result thresholds
  in the feature ledger; retain the original nine milestones.

The request includes collection/delivery inconvenience in ranking, while the
existing agreed invariant excludes geographic convenience scoring. Monetary
delivery costs remain included and location/collection terms remain visible for
manual judgement. Clarify any additional non-geographic handling-effort factor
before implementation; no distance or travel-time score is authorised here.

### Previously recorded open questions

- Exact permitted source URLs/search regions, authentication setup, rate limits,
  permission scope and representative page fixtures for each live adapter.
- Minimum comparables, evidence freshness, asking-price discount, sale-time model,
  confidence thresholds, allocation weights and default filters.
- Capitalised vs immediately expensed repairs/delivery; accounting for write-offs,
  refunds, losses and corrections; zero-day and average profit/day definitions.
- Precise ageing thresholds and achievement criteria/edit behaviour.
- Personal backup cadence, migrations and recovery UX; future private-account
  architecture compatible with the owner's hosting constraints.
- Public listing/image redistribution scope; manual SQLite recovery after expiry.
- Copyright holder for optional file notices.
