# FF-016: deferred private accounts and sync

## Current boundary

GitHub Pages serves public marketplace evidence. Financial records, inventory,
activity, achievements, dismissals and preferences are browser-local. A local
profile or JSON backup is not an authenticated account, server privacy boundary
or cross-device synchronisation. Backups contain private financial information
and must stay out of the repository, Pages and engine-history artifacts.

FF-016 remains unimplemented and `passes: false`. The agreed static hosting
architecture supplies no private-write service, identity provider, invitation
administrator or backend deployment credentials. Public repository workflows
must not be repurposed to store private user snapshots.

## Required implementation boundary

A separate HTTPS backend must own invitation authentication, sessions and private
storage. The dashboard can continue reading shared discovery from Pages. The
backend must derive ownership from the authenticated session, never an owner ID
submitted by a browser. Every private read and write must enforce that ownership.
Session credentials must not enter public datasets, URLs, workflow logs or local
financial exports.

Reuse the versioned financial-record contract and complete chronological
validation before accepting a replacement. Store each user's records and
preferences separately from public marketplace history. Writes need an atomic
revision check: concurrent edits must produce an explicit conflict, preserving
both recoverable versions instead of silently overwriting a device's changes.
An imported backup is validated before it changes a user's stored state.

## Evidence needed before the feature can pass

- Deploy an explicitly selected private backend with invitation issuance,
  expiration/revocation and secure session handling.
- Test with two genuinely authenticated users: attempts to read or write another
  user's finances, inventory, activity, achievements and preferences must fail.
- Test two devices for the same user: initial download, an accepted edit, a stale
  concurrent edit, conflict recovery, sign-out and session expiration.
- Verify public discovery remains shared and that private snapshots, session
  credentials and invitation tokens never appear in Pages or Actions artifacts.
- Preserve validated local export/import recovery. Update the interface's account
  wording only after real authentication and cross-device behaviour are verified.
