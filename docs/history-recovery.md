# Public history persistence and recovery

Daily Pages runs restore `engine-history` from the latest successful main Pages
workflow before collecting anything. Restoration verifies SQLite integrity and
all public listing payloads before atomically moving the database into `data/`.
Source outcomes and the last fully completed scan are persisted in the same
database. The deployed JSON exposes aggregate observation counts, not SQLite.

An expected artifact that is missing, expired, empty, corrupt or inaccessible
fails the run before collection and deployment. Existing local files are never
overwritten. Only a repository with no previous successful Pages run starts a
new history. No download failure is treated as that first-run condition.

## Recovering after an artifact loss

1. Find a successful `main` run of **Daily discovery and Pages** with an unexpired
   `engine-history` artifact. Artifacts are retained for 90 days; daily successful
   runs keep carrying earlier observations into the newest artifact.
2. Use the workflow's **Run workflow** form and supply that run's numeric ID in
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
