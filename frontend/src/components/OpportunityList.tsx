import { useState, type FormEvent } from 'react'
import { Button } from './ui/button'
import {
  filterOpportunities,
  type Opportunity,
  type Sort,
} from '@/lib/discovery'
import { money } from '@/lib/ledger'
import { ListingEconomics } from './ListingEconomics'
const amount = (value: number | null | undefined) =>
  value == null ? 'Unknown' : money(value)
export function OpportunityList({
  items,
  blocked,
  onBuy,
  onDismiss,
}: {
  items: Opportunity[]
  blocked: boolean
  onBuy: (candidate: Opportunity, data: FormData) => void
  onDismiss: (candidate: Opportunity) => void
}) {
  const [filters, setFilters] = useState({
    query: '',
    category: '',
    source: '',
    confidence: '',
    maximumDays: 3650,
    maximumExposure: 100,
    sort: 'score' as Sort,
  })
  const visible = filterOpportunities(items, filters)
  return (
    <section
      className="opportunities ledger-section ledger"
      aria-labelledby="opportunities-title"
    >
      <div className="section-heading">
        <h2 id="opportunities-title">
          Daily opportunities{' '}
          <span className="count">{visible.length} eligible</span>
        </h2>
      </div>
      <p>
        Expected values are estimates. Risk-adjusted net profit/day sets the
        default order. Check original listings and all costs before buying.
      </p>
      <div className="ledger-form">
        <label>
          Search titles
          <input
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          />
        </label>
        <label>
          Category
          <select
            value={filters.category}
            onChange={(e) =>
              setFilters({ ...filters, category: e.target.value })
            }
          >
            <option value="">All categories</option>
            {[
              ...new Set(
                items
                  .map((x) => x.item.category)
                  .filter((x): x is string => Boolean(x)),
              ),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Source
          <select
            value={filters.source}
            onChange={(e) => setFilters({ ...filters, source: e.target.value })}
          >
            <option value="">Both marketplaces</option>
            <option value="facebook">Facebook Marketplace</option>
            <option value="trademe">Trade Me</option>
          </select>
        </label>
        <label>
          Confidence
          <select
            value={filters.confidence}
            onChange={(e) =>
              setFilters({ ...filters, confidence: e.target.value })
            }
          >
            <option value="">All confidence</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <label>
          Maximum selling days
          <input
            type="number"
            min="1"
            max="3650"
            value={filters.maximumDays}
            onChange={(e) =>
              setFilters({ ...filters, maximumDays: Number(e.target.value) })
            }
          />
        </label>
        <label>
          Maximum bankroll exposure (%)
          <input
            type="number"
            min="1"
            max="100"
            value={filters.maximumExposure}
            onChange={(e) =>
              setFilters({
                ...filters,
                maximumExposure: Number(e.target.value),
              })
            }
          />
        </label>
        <label>
          Sort by
          <select
            value={filters.sort}
            onChange={(e) => {
              const value = e.target.value
              if (
                [
                  'score',
                  'profit',
                  'price',
                  'category',
                  'source',
                  'time',
                  'exposure',
                  'confidence',
                ].includes(value)
              )
                setFilters({ ...filters, sort: value as Sort })
            }}
          >
            {(
              [
                'score',
                'profit',
                'price',
                'category',
                'source',
                'time',
                'exposure',
                'confidence',
              ] as const
            ).map((x, i) => (
              <option value={x} key={x}>
                {
                  [
                    'Risk-adjusted profit / day',
                    'Net profit (highest first)',
                    'Price (lowest first)',
                    'Category',
                    'Source',
                    'Selling time (shortest first)',
                    'Exposure (lowest first)',
                    'Confidence (highest first)',
                  ][i]
                }
              </option>
            ))}
          </select>
        </label>
      </div>
      {blocked ? (
        <p role="alert">
          Restore access to saved finances/preferences before using discovery
          actions.
        </p>
      ) : !visible.length ? (
        <p role="status">
          No opportunities meet the evidence, cash and filter limits. No live
          scan is implied.
        </p>
      ) : (
        <ul className="opportunity-list">
          {visible.map((candidate) => {
            const { item, rank, valuation } = candidate
            return (
              <li key={`${item.marketplace}:${item.id}`}>
                <div className="listing-overview">
                  <div>
                    <h3>{item.title}</h3>
                    <p>
                      {item.marketplace === 'facebook'
                        ? 'Facebook Marketplace'
                        : 'Trade Me'}{' '}
                      · {item.location ?? 'Location unknown'} ·{' '}
                      {item.category ?? 'Category unknown'}
                    </p>
                    <p>
                      Cash-eligible opportunity · estimates, not guaranteed
                      returns.
                    </p>
                  </div>
                  <ListingEconomics
                    item={item}
                    rank={rank}
                    valuation={valuation}
                  />
                </div>
                <p>
                  {valuation.outliers_removed} outliers removed · evidence{' '}
                  {valuation.evidence_as_of ?? 'unknown'}
                </p>
                <p>
                  Upfront {money(candidate.upfrontCents)} ·{' '}
                  {candidate.cashPercent.toFixed(1)}% available cash · actual
                  item cost {candidate.bankrollPercent.toFixed(1)}% bankroll ·
                  maximum permitted allocation{' '}
                  {money(candidate.allocationCents)} (
                  {candidate.exposurePercent}% policy ceiling, further limited
                  by cash)
                </p>
                <p>{candidate.allocationReason}</p>
                <details>
                  <summary>Costs, evidence and work</summary>
                  <dl className="opportunity-costs">
                    {[
                      ['Purchase', item.price_cents],
                      ['Inbound delivery', item.delivery_cents],
                      ['Outbound delivery', item.selling_delivery_cents],
                      ['Selling fees', item.fees_cents],
                      ['Materials / repairs', item.repair_cents],
                      ['Other', item.other_cents],
                      ['Value uplift', item.value_uplift_cents],
                      ['Incremental profit', rank.incremental_profit_cents],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt>{label}</dt>
                        <dd>
                          {amount(typeof value === 'number' ? value : null)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p>
                    {item.model ?? 'Model unknown'} · condition{' '}
                    {item.condition ?? 'unknown'} ·{' '}
                    {Object.entries(item.specifications ?? {})
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(', ') || 'Specifications unknown'}
                  </p>
                  <p>
                    Work: {item.work_description ?? 'Unknown'} ·{' '}
                    {item.work_minutes ?? 'Unknown'} minutes
                  </p>
                  <p>
                    {valuation.reason} {rank.reason}
                  </p>
                  <p>
                    Listed {item.listed_on ?? 'unknown'} · observed{' '}
                    {item.observed_on ?? 'unknown'}
                  </p>
                </details>
                <div className="form-actions">
                  <a
                    className="listing-link"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Original listing ↗
                  </a>
                  <Button
                    disabled={blocked}
                    onClick={() => onDismiss(candidate)}
                  >
                    Dismiss {item.title}
                  </Button>
                </div>
                <details>
                  <summary>Record Bought — confirm actual costs</summary>
                  <p>
                    This records a completed purchase locally. It never
                    purchases from the marketplace. Confirm every acquisition
                    cost; future selling costs remain estimates.
                  </p>
                  <form
                    className="ledger-form"
                    onSubmit={(e: FormEvent<HTMLFormElement>) => {
                      e.preventDefault()
                      onBuy(candidate, new FormData(e.currentTarget))
                    }}
                  >
                    <label>
                      Actual purchase date
                      <input
                        name="date"
                        type="date"
                        required
                        defaultValue={new Date().toISOString().slice(0, 10)}
                      />
                    </label>
                    {(['price', 'delivery', 'repairs', 'other'] as const).map(
                      (field, i) => (
                        <label key={field}>
                          {
                            [
                              'Actual purchase price',
                              'Actual inbound delivery',
                              'Actual repair / materials',
                              'Actual other acquisition costs',
                            ][i]
                          }{' '}
                          ($NZ)
                          <input
                            name={field}
                            required
                            inputMode="decimal"
                            pattern="[0-9]+(\.[0-9]{1,2})?"
                            defaultValue={
                              ([
                                item.price_cents,
                                item.delivery_cents,
                                item.repair_cents,
                                item.other_cents,
                              ][i] ?? undefined) === undefined
                                ? ''
                                : (
                                    ([
                                      item.price_cents,
                                      item.delivery_cents,
                                      item.repair_cents,
                                      item.other_cents,
                                    ][i] ?? 0) / 100
                                  ).toFixed(2)
                            }
                          />
                        </label>
                      ),
                    )}
                    <div className="form-actions">
                      <Button type="submit" disabled={blocked}>
                        Confirm actual purchase
                      </Button>
                    </div>
                  </form>
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
