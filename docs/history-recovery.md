# Public history persistence and recovery

The workflow split includes an idempotent legacy repair. GitHub CLI's
`workflowName` reflects the current renamed workflow, so selection uses each run's
historical `name`. Before accepting an unmigrated Fetch data artifact, restore
validates the last successful combined-workflow history and merges missing exact
observations without replacing newer fetch history/source state. A private SQLite
`history_migrations` marker records the source run; later fetches do not depend on
the old artifact remaining unexpired. Missing/corrupt legacy evidence fails before
the destination database is replaced.

**Fetch data** restores `engine-history` from the latest successful main fetch
before collecting anything. On migration, its first run inherits the latest old
**Daily discovery and Pages** history. New **Publish site** runs never own history.
Restoration verifies SQLite integrity and
all public listing payloads before atomically moving the database into `data/`.
Source outcomes and the last fully completed scan are persisted in the same
database. The deployed JSON exposes aggregate observation counts, not SQLite.

An expected artifact that is missing, expired, empty, corrupt or inaccessible
fails the run before collection and deployment. Existing local files are never
overwritten. Only a repository with no previous successful collection run starts a
new history. No download failure is treated as that first-run condition.

## Recovering after an artifact loss

1. Find a successful `main` run of **Fetch data** (or the legacy **Daily discovery
   and Pages**) with an unexpired
   `engine-history` artifact. Artifacts are retained for 90 days; daily successful
   runs keep carrying earlier observations into the newest artifact.
2. Use **Fetch data → Run workflow** and supply that run's numeric ID in
   `history_run_id`. Leave it empty for ordinary daily/manual runs. Recovery uses
   the selected artifact, validates it, then resumes normal collection.
3. Confirm the run's restore count and the site's public-history counts increase
   rather than restarting. A failed source retains its previous evidence/date and
   last success timestamp, but is excluded from recommendations until healthy.

If all copies have expired or been deleted, the service intentionally stops;
history cannot be reconstructed from a current asking-price dataset. Restore an
independently retained public-history artifact before resuming. Do not commit a
database, credentials or personal browser backups to Git to work around this.

## Publication boundary

Only `frontend/dist/` is uploaded to Pages. A pre-upload gate rejects SQLite,
environment files, credential/cookie files, local financial backup JSON and
unexpected public-data fields. Marketplace listing payloads are validated again.
The database artifact is uploaded separately. Private finances/dismissals and
calibration records remain in browser storage and deliberate local backup files.

## Independent site publication

**Fetch data** runs daily and on engine changes, uploads `engine-history` and the
public-only `discovery-data` JSON artifact, and reports each source outcome.
**Publish site** runs after a successful main fetch or on frontend changes/manual
dispatch. It validates and copies only `discovery-data` from the selected successful
fetch, then builds/deploys the UI. Its optional `fetch_run_id` chooses a specific
successful fetch; otherwise it uses the latest. Missing/expired artifacts fail
publication without replacing the live site or fabricating an empty dataset.

A partial fetch can still publish honest source warnings and successful-source
listings. A workflow-level fetch error does not trigger a new deployment. Fetch
history therefore survives build/deployment failures, and publishing UI changes
does not scrape marketplaces or cancel a fetch.
