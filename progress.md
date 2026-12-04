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
