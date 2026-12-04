# Engine history

`history.sqlite` is generated locally and retained between daily workflow runs in
GitHub Actions artifacts. It contains only marketplace observations. It is never
deployed to Pages or committed. Artifacts expire after 90 days without refresh;
download an artifact for an independent backup. A missing previous artifact after
an established successful run must fail the refresh rather than reset history.

Optional imports belong in `data/imports/` (gitignored). Input is a JSON array
matching `engine/src/flipfinder/models.py`. Unknown delivery is `null`, never zero.
No credentials, authentication state, private finances or marketplace messages go
in public datasets. Only `frontend/dist/` is deployed.
