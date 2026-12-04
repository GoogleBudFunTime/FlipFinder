# Listing identity and availability

Imports may supply `availability` (`active`, `unavailable`, or `unknown`) and
`cross_post_id`, an evidence-backed identifier for one physical item. Unknown
availability is the default and prevents recommendations. Unavailable asking
listings are removed from publication, retaining their observations in SQLite.
Latest dated source observations supersede old prices and availability.

Cross-posts are grouped only with an explicit shared identifier and matching
model, condition and specifications. Similar titles alone never merge items.
The latest observation is primary; a same-day tie uses the higher asking price.
All source URLs are retained as aliases for private bought/dismissed suppression.
Verified-sale comparables are deduplicated too. Stale/future observations cannot
resurrect as recommendations when an old publication remains online: the browser
also checks the seven-day candidate and 30-day comparable windows.

Per-source imported/not-imported coverage is partial evidence, never a successful
live scan. Only the local ledger contains purchases and dismissals; public history
and another browser profile remain unaffected. These rules are fixture-verified;
live source compatibility belongs to FF-003.
