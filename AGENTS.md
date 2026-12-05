# Working on FlipFinder

## Start every session

1. Read `progress.md` first, then this file, `docs/spec.md` and `feature_list.json`.
2. Inspect existing files and user changes before editing.
3. Pick exactly one unfinished feature and read all its acceptance steps.
4. Work mainly on `main`; use short branches for discovery work and merge all
   completed, verified work back to `main`. Keep each feature narrow and complete.
5. Verify the feature, update the progress log, then commit the feature.
6. Do not push, publish manually or change repository settings without permission.

## Product invariants

- New Zealand only; Facebook Marketplace and Trade Me only.
- Money is NZD, labelled `$NZ`; store monetary values in integer cents.
- Rank conservative expected net profit/day, never optimistic headline profit.
- Include purchase, delivery, fees, repairs and all other applicable expenses.
- Unknown delivery is unknown, not free. Show confidence and evidence counts.
- Keep verified-sale evidence separate from active asking prices.
- No AI, emails, notifications or automatic purchasing/selling/repricing.
- No travel-distance, travel-time or geographic-convenience scoring.
- Location remains visible for manual judgement.
- Exclude subjective/speculative markets and complex or specialist repairs.
- Simple cleaning/maintenance should ordinarily take about ten minutes or less.
- Never recommend spending above available cash or user exposure limits.
- Buying converts cash to inventory at cost; it does not destroy bankroll.
- Deposits/withdrawals are not profit. Do not count unrealised appreciation.
- Deposit 300, buy 200, sell 260 less 10 means bankroll 350 and profit 50 NZD.

## Architecture and privacy

- `engine/`: independent Python collection, valuation and public-data publication.
- `frontend/`: React/TypeScript dashboard and personal local financial records.
- SQLite stores marketplace history; static versioned JSON serves the frontend.
- GitHub Actions runs daily; GitHub Pages serves only `frontend/dist/`.
- SQLite persists in Actions artifacts, not public Pages assets or Git commits.
- Browser-local records require export/import backup; accounts/sync are deferred.
- No server-enforced privacy is possible with a static local profile.
- Never export private finances, messages, credentials, cookies or browser state.
- Never print authentication state or secrets to workflow logs.
- Collection is bounded to the documented public catalogue root/descendants,
  pagination and comparable searches, plus Facebook seeds. Show actual per-source
  outcomes; blocked access or unknown evidence must not become successful scans
  or fabricated recommendations.
- Imports and rebuilds must never claim a completed live scan.

## Setup

- Use Node 24+ and pnpm 12.16.1, pinned in the root package metadata.
- Use uv and Python 3.12+, pinned by `.python-version`.
- `./init.sh` installs locked dependencies and starts the frontend.
- `./init.sh check` installs and runs the complete scaffold checks.
- Run root commands from the repository root unless a path is specified.
- Do not substitute npm/pip workflows or introduce another lockfile.

## Frontend commands

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm --dir frontend test -- src/lib/dataset.test.ts
pnpm --dir frontend test -- -t 'rejects non-NZD'
pnpm format
pnpm format:check
```

## Engine commands

```sh
uv sync --locked --all-packages --group dev
uv run --package flipfinder-engine pytest
uv run --package flipfinder-engine pytest engine/tests/test_pipeline.py
uv run --package flipfinder-engine pytest engine/tests/test_pipeline.py -k unknown_delivery
uv run --package flipfinder-engine ruff check .
uv run --package flipfinder-engine ruff check --fix .
uv run --package flipfinder-engine ruff format .
uv run --package flipfinder-engine flipfinder
uv run --package flipfinder-engine playwright install chromium
```

## Imports, naming and types

- TypeScript is strict; prefer explicit domain types at data boundaries.
- Validate external JSON at runtime before using it; keep contracts in sync.
- Use type-only imports where appropriate and `@/` for frontend source imports.
- Components/types use PascalCase; functions/variables use camelCase.
- Python modules, functions and variables use snake_case; classes use PascalCase.
- Let Ruff sort Python imports; use absolute package imports.
- Avoid `any`, unchecked casts and broad exception swallowing.
- Reuse existing helpers and installed libraries before adding dependencies.
- No speculative service layers, wrappers, fallback chains or generalised options.

## Formatting and implementation

- Run Prettier for JS/TS, CSS, JSON and Markdown; do not hand-align formatting.
- Use the existing single-quote, no-semicolon TypeScript style.
- Use Ruff formatting for Python with the configured 100-character limit.
- Keep components/functions focused and names descriptive.
- Comment rationale and known limits, not obvious syntax.
- Keep costs/estimates and financial actuals separate in models.
- Surface breaking contract changes before implementation; version migrations.

## Errors and collection

- Validate complete input before altering persistent history.
- Preserve existing output on failure; publish datasets atomically.
- Fail visibly when expected history is unavailable; never silently reset it.
- Expose partial failure, stale evidence and source status honestly.
- Owner confirmed scraping permission for both marketplaces during setup.
- Stay within that scope; stop on blocks, challenges or access denials.
- Do not implement CAPTCHA/access-control bypass or anti-bot evasion.
- Playwright Stealth is installed by request but not activated by this scaffold.
- Use bounded browser navigation; close contexts/browsers in adapter ownership.
- Fixture tests do not establish live-site compatibility or successful discovery.

## UI conventions

- Reuse semantic theme tokens, the local UI primitives and Lucide icons.
- Tailwind v4 is configured through the Vite plugin; shadcn aliases are ready.
- Motion, Recharts and TanStack Table are installed for relevant future features.
- Do not add ornamental motion or fake data to make an empty feature look finished.
- Preserve desktop density while supporting 390px and 320px reflow.
- Use semantic controls, visible focus, accessible names and non-colour status cues.
- Support keyboard use, reduced motion, long content and both themes.
- Verify browser changes at 1440×900 and 390×844, plus relevant 320px reflow.
- Exercise affected loading, empty, error, retry and success states.
- Save screenshots outside tracked source and record evidence in `progress.md`.

## Feature ledger and progress

- Never delete or reword existing `feature_list.json` entries or acceptance steps.
- Preserve entry shape: `id`, `category`, `description`, `steps`, `passes`.
- Only set `passes: true` after every acceptance step has actually been verified.
- A scaffold or mock is not proof of a complete product feature.
- Add new entries only for newly agreed requirements; keep IDs stable.
- Append one progress entry per session: date, feature, changes, checks, blockers,
  decisions and next action. Start from the last recorded state.
- Leave unverified features false and describe exactly what remains.

## Verification and commits

- Run focused tests for changed logic; isolate failures before broader checks.
- Never modify a test just to make it pass. Stop after three failed fix attempts.
- New money, parsing, ranking or security logic needs meaningful edge-case tests.
- Check export-to-reader compatibility and unknown-cost/freshness invariants.
- Run build, lint and formatting checks relevant to the completed change.
- Check the intended diff and Git status before staging; never commit secrets.
- Use Conventional Commits, e.g. `feat(engine): collect authorised Trade Me listings`.
- Commit after each completed, verified feature; do not bundle unrelated features.
- Repository had no Cursor or Copilot instruction files at scaffold creation.
