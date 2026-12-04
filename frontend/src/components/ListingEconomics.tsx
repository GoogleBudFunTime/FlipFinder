import type { Dataset } from '@/lib/dataset'
import { isFreshEvidence } from '@/lib/evidence'
import { money } from '@/lib/ledger'

export function ListingEconomics({
  item,
  valuation,
  rank,
  sourceHealth,
}: {
  item: Dataset['listings'][number]
  valuation?: Dataset['valuations'][number]
  rank?: Dataset['rankings'][number]
  sourceHealth?: string
}) {
  const freshnessReason = !isFreshEvidence(item.observed_on, 7)
    ? 'Listing observation is stale, future-dated or missing (7-day limit).'
    : ['blocked', 'error', 'partial'].includes(sourceHealth ?? '')
      ? `Source coverage is ${sourceHealth}; estimates are not actionable.`
      : valuation && !isFreshEvidence(valuation.evidence_as_of, 30)
        ? 'Comparable evidence is stale, future-dated or missing (30-day limit).'
        : ''
  const resaleReason =
    freshnessReason ||
    (valuation?.resale_cents == null
      ? (valuation?.reason ?? 'No matched model/condition valuation published.')
      : '')
  const timeReason =
    freshnessReason ||
    (valuation?.selling_days == null
      ? 'Insufficient matched sale-duration evidence.'
      : '')
  const missingCosts = [
    ['inbound delivery', item.delivery_cents],
    ['outbound delivery', item.selling_delivery_cents],
    ['selling fees', item.fees_cents],
    ['repairs/materials', item.repair_cents],
    ['other expenses', item.other_cents],
  ]
    .filter(([, value]) => value == null)
    .map(([label]) => label)
  const profitReason =
    resaleReason ||
    (missingCosts.length ? `Unknown costs: ${missingCosts.join(', ')}.` : '') ||
    (rank?.net_profit_cents == null
      ? (rank?.reason ?? 'No full-cost ranking published.')
      : '')
  const dayReason =
    profitReason ||
    timeReason ||
    (rank?.profit_per_day_cents == null
      ? (rank?.reason ?? 'No full-cost profit/day published.')
      : '')
  const metrics = [
    {
      label: 'Expected net profit / day',
      value: rank?.profit_per_day_cents,
      reason: dayReason,
    },
    { label: 'Purchase price', value: item.price_cents, reason: '' },
    {
      label: 'Expected resale price',
      value: valuation?.resale_cents,
      reason: resaleReason,
    },
    {
      label: 'Expected net profit',
      value: rank?.net_profit_cents,
      reason: profitReason,
    },
    {
      label: 'Estimated days to sell',
      value: valuation?.selling_days,
      reason: timeReason,
    },
  ]
  return (
    <section
      className="listing-economics"
      aria-label="Estimated listing economics"
    >
      <dl>
        {metrics.map(({ label, value, reason }, index) => (
          <div
            key={label}
            className={index === 0 ? 'economics-primary' : undefined}
          >
            <dt>{label}</dt>
            <dd>
              {reason || value == null
                ? 'Unknown'
                : label === 'Estimated days to sell'
                  ? `${value} days`
                  : money(value)}
            </dd>
            {reason && <small>{reason}</small>}
          </div>
        ))}
      </dl>
      <p className="economics-evidence">
        {valuation
          ? `${valuation.verified_sale_count} verified-sale comparables · ${valuation.asking_count} asking-price comparables · ${valuation.confidence} confidence · evidence ${valuation.evidence_as_of ?? 'undated'}`
          : 'Comparable counts, confidence and evidence date unknown: no matched valuation published.'}
      </p>
      <p className="economics-evidence">
        {valuation?.reason ?? 'Asking price alone is not resale evidence.'}
      </p>
      <p className="economics-evidence">
        {valuation?.qualification_reason ??
          'Category qualification not recorded; category name alone does not establish suitability.'}
      </p>
    </section>
  )
}
