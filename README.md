# FlipFinder

A personal-first New Zealand second-hand opportunity dashboard. FlipFinder is
being built to rank Facebook Marketplace and Trade Me bargains by conservative
expected net profit per day, while protecting available cash and limiting unsold
inventory. All financial displays use NZD (`$NZ`).

## Status

The dashboard includes conservative valuation/ranking, cash-safe filters, a private
local financial ledger with backups, analytics and achievements. Daily Actions now
attempt bounded public NZ multi-category collection and publish real source outcomes and
listings. Facebook currently requires login and is reported as blocked; Trade Me
has been live-verified locally. Missing evidence never becomes invented profit.
See `feature_list.json` and `progress.md` for acceptance status and remaining limits.

## Stack

- **Frontend:** React, strict TypeScript, Vite, Tailwind CSS v4, shadcn/ui-style
  local components, Lucide React, Motion, Recharts, TanStack Table and Zustand.
- **Engine:** Python 3.12+, Playwright, Pandas, RapidFuzz and Pydantic. The requested
  Playwright Stealth dependency is installed; evasion techniques are not enabled.
- **Storage:** SQLite for public marketplace history; versioned JSON for the site.
  Personal financial storage is browser-local with export/import backup.
- **Tooling:** Node 24+, pnpm 12, uv, ESLint, Prettier, Ruff, Vitest and pytest.
- **Deployment:** daily GitHub Actions pipeline and GitHub Pages. No backend server.

## Start

Install Node 24+, pnpm 12.16.1 and uv, then:

```sh
./init.sh           # install locked dependencies and start Vite
./init.sh check     # install, format-check, lint, test and build
```

The server prints its local URL (normally `http://localhost:5173`). From the root:

```sh
pnpm dev
pnpm build
pnpm lint
pnpm test
pnpm --dir frontend test -- src/lib/dataset.test.ts
uv run --package flipfinder-engine pytest engine/tests/test_pipeline.py -k unknown_delivery
uv run --package flipfinder-engine ruff check .
uv run --package flipfinder-engine flipfinder
```

The engine command without input writes an empty `not_configured` publication.
For authorised observations, supply `--input data/imports/listings.json`, a JSON
array conforming to `engine/src/flipfinder/models.py`. Imports are never labelled
as live scans, and unknown delivery costs remain unknown.

To fetch the configured public pages locally, install the browser and collect:

```sh
uv run --package flipfinder-engine playwright install chromium
uv run --package flipfinder-engine flipfinder --collect
```

## Layout

- `engine/src/flipfinder/`: public data contracts, import/publication pipeline,
  CLI and authorised browser navigation foundation.
- `engine/tests/`: data-boundary, history and browser failure tests.
- `frontend/src/`: dashboard shell, public-data reader and local UI primitives.
- `frontend/public/data/`: public dataset served at the configured Pages base path.
- `data/`: ignored SQLite history; see `data/README.md` for retention limits.
- `docs/spec.md`, `feature_list.json`, `progress.md`: requirements and delivery log.

## Daily publication

Enable **Settings → Pages → Source: GitHub Actions** on the GitHub repository.
Push `main` to run checks and deploy. The Pages workflow also runs daily at 17:17
UTC (06:17 NZST / 07:17 NZDT), subject to GitHub scheduling delays, and can be
started manually. It restores the last successful run's SQLite artifact, generates
JSON, builds with `/<repository-name>/`, retains history for 90 days and deploys
only `frontend/dist`. Download history artifacts for independent backups.

The scheduled workflow calls `flipfinder --collect` and displays source attempt
times, successful-source times, counts, blocks/errors and fetched listings on the
site. Collection scope, rate limits and field limitations are in `docs/collection.md`.
The owner confirmed permission for both marketplaces during setup; adapters must
respect that permission's scope and stop on login challenges, denials and blocks.
If access stops being available, use approved API access or authorised exports.

GitHub Pages content and Actions artifacts must never contain personal finances,
session cookies or credentials. Browser-local profiles are not secure accounts,
do not sync across devices, and require backups. Invitations and server-enforced
private accounts are deferred until the architecture can support them.
The required backend, ownership and cross-device verification boundary is recorded
in [the private-account plan](docs/private-accounts.md); FF-016 remains unimplemented.

## Contributing

Read `AGENTS.md` and `progress.md` first. Work on one feature at a time on main,
using a short branch for discovery work when needed,
use Conventional Commits, and mark a feature as passing only after its acceptance
steps are verified. See `docs/spec.md` for accounting and ranking invariants.

## License

Apache-2.0. See `LICENSE`.
