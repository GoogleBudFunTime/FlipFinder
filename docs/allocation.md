# Personal opportunity allocation

All calculations run in the current browser. Cash is spendable; unsold inventory
is held at actual acquisition cost. Bankroll is their sum, not unrealised resale.
The published full-cost ranking remains separate from this personal policy.

For each fresh supported positive-profit opportunity, compute four weights capped
at one:

- Evidence support: medium confidence uses verified-sale count / 10; low confidence
  uses asking count / 10, divided by four. Insufficient evidence has zero support.
- Speed: 7 / conservative selling days.
- Net return: twice expected net profit / full upfront cost. A genuinely zero-cost
  item with positive net profit has weight one, not a division-by-zero shortcut.
- Daily return: expected net profit/day divided by 1% of the user's bankroll.

Policy ceiling = floor(2 + 18 × all four weights), capped by the user's maximum
single-item percentage. Unsupported time, nonpositive profit, no support or failed
category qualification permits zero exposure. These are conservative policy
weights, **not measured sale probabilities**. Ordinary three-sale items generally
have small exposure; fast, efficient ten-sale items can reach 20%. Slow, uncertain
or capital-heavy low-return items receive less exposure or are excluded.

The permitted monetary allocation is the lower of available cash and
floor(bankroll cents × ceiling / 100). Integer `BigInt` multiplication prevents
rounding above a hard ceiling. This is a maximum, not a purchase or reservation.
The actual item's full upfront cost and percentage are displayed separately.

Default personalised ordering weights the published adjusted score by the policy
percentage and divides by (1 + actual upfront cost / bankroll). It favours supported
capital-efficient returns, with marketplace and listing ID breaking ties. Alternate
profit/price/category/source/time/exposure/confidence sorts remain explicit choices.
Filters act on currently eligible items; preferences, cash and evidence recalculate
eligibility. Exclusions explain failed evidence, private suppression, cash, policy
or profit/price limits. A greedy suggested basket follows this order and never
spends more than available cash. It does not reserve funds.

Purchase confirmation recalculates the same policy using actual acquisition costs,
revised net profit, current ledger balances and preferences, and rejects expired
listing/comparable evidence. No distance, travel time or geographic-convenience
factor is used. Location and monetary delivery costs remain visible for judgement.
