import type { Dataset } from '@/lib/dataset'
import { money, purchaseCost, type Ledger } from '@/lib/ledger'
import { inventoryAgeing } from '@/lib/inventory'
import { Button } from '@/components/ui/button'

export function Inventory({
  ledger,
  dataset,
  evidenceError,
  reloadEvidence,
}: {
  ledger: Ledger
  dataset: Dataset | null
  evidenceError: string | null
  reloadEvidence: () => void
}) {
  const rows = inventoryAgeing(ledger, dataset)
  return (
    <section
      className="opportunities ledger-section"
      aria-labelledby="inventory-title"
    >
      <h2 id="inventory-title">
        Inventory <span className="count">{rows.length} unsold</span>
      </h2>
      <p>
        Age is measured against your frozen original holding estimate:
        approaching at 75%, overdue at the estimate and long-held beyond twice
        the estimate. Fresh matched valuation is capped at the original resale
        target, with a further 10% overdue or 20% long-held discount to help
        release capital.
      </p>
      <p>
        Advisory only. No listing price, sale status, cash balance or
        inventory-at-cost value changes. Profit projections use actual
        acquisition costs and original estimated selling costs; confirm actual
        selling expenses before deciding.
      </p>
      <p>
        Current selling days are an estimate of remaining time from today, not a
        deadline. Projected total holding days = elapsed days + remaining days
        (minimum one day). Current profit/day uses that total, including days
        already held. No supported remaining-time estimate means unknown
        profit/day. Model matching stays in this browser; edit the purchase's
        comparable identity for older records.
      </p>
      <Button onClick={reloadEvidence}>Refresh inventory evidence</Button>
      {evidenceError ? (
        <p role="alert">
          Public evidence unavailable: {evidenceError} Your local ledger is
          unchanged.
        </p>
      ) : !dataset ? (
        <p role="status">
          Loading public evidence. Your local ledger is unchanged.
        </p>
      ) : null}
      {rows.length ? (
        <ul className="record-list">
          {rows.map((row) => (
            <li key={row.purchase.id}>
              <div className="listing-overview">
                <div>
                  <h3>{row.purchase.name}</h3>
                  <p>
                    <strong>{row.stage}</strong> · held {row.heldDays} day
                    {row.heldDays === 1 ? '' : 's'} · original estimate{' '}
                    {row.purchase.estimate
                      ? `${row.purchase.estimate.days} days`
                      : 'not recorded'}
                  </p>
                  <p>
                    Bought {row.purchase.date} ·{' '}
                    {money(purchaseCost(row.purchase))} at cost · original
                    resale{' '}
                    {row.purchase.estimate
                      ? money(row.purchase.estimate.resale)
                      : 'unknown'}
                  </p>
                  <p>
                    Current evidence:{' '}
                    {row.fresh
                      ? 'Fresh matched comparable valuation'
                      : 'Unavailable, stale, source failed or unmatched'}
                    {row.valuation
                      ? ` · as of ${row.valuation.evidence_as_of ?? 'unknown'} · ${row.valuation.verified_sale_count} verified sales / ${row.valuation.asking_count} asks · ${row.valuation.confidence} confidence`
                      : ''}
                  </p>
                  <p>
                    Suggested resale:{' '}
                    <strong>
                      {row.suggested === null
                        ? 'Unknown'
                        : money(row.suggested)}
                    </strong>{' '}
                    · projected net profit/loss:{' '}
                    <strong>
                      {row.profit === null ? 'Unknown' : money(row.profit)}
                    </strong>
                  </p>
                  {row.valuation && <p>{row.valuation.reason}</p>}
                  {row.purchase.url && (
                    <a
                      className="listing-link"
                      href={row.purchase.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Review original listing ↗
                    </a>
                  )}
                </div>
                <section
                  className="listing-economics"
                  aria-label="Inventory projected economics"
                >
                  <dl>
                    <div className="economics-primary">
                      <dt>Current projected net profit / day</dt>
                      <dd>
                        {row.profitPerDay === null
                          ? 'Unknown'
                          : money(row.profitPerDay)}
                      </dd>
                    </div>
                    {[
                      ['Actual purchase price', money(row.purchase.price)],
                      [
                        'All-in actual acquisition cost',
                        money(purchaseCost(row.purchase)),
                      ],
                      [
                        'Original expected resale',
                        row.purchase.estimate
                          ? money(row.purchase.estimate.resale)
                          : 'Unknown',
                      ],
                      [
                        'Original expected net profit',
                        row.originalProfit === null
                          ? 'Unknown'
                          : money(row.originalProfit),
                      ],
                      [
                        'Original expected net profit / day',
                        row.originalProfitPerDay === null
                          ? 'Unknown'
                          : money(row.originalProfitPerDay),
                      ],
                      [
                        'Original total holding days',
                        row.purchase.estimate
                          ? `${row.purchase.estimate.days} days`
                          : 'Unknown',
                      ],
                      ['Elapsed holding days', `${row.heldDays} days`],
                      [
                        'Estimated remaining days',
                        row.remainingDays === null
                          ? 'Unknown'
                          : `${row.remainingDays} days`,
                      ],
                      [
                        'Projected total holding days',
                        row.totalDays === null
                          ? 'Unknown'
                          : `${row.totalDays} days`,
                      ],
                      [
                        'Current advisory resale',
                        row.suggested === null
                          ? 'Unknown'
                          : money(row.suggested),
                      ],
                      [
                        'Current projected net profit',
                        row.profit === null ? 'Unknown' : money(row.profit),
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {row.profitPerDay === null && (
                    <p>
                      Unknown: fresh matched resale, remaining-time evidence and
                      a recorded selling-cost baseline are required.
                    </p>
                  )}
                </section>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>No inventory yet. Record a purchase after adding available cash.</p>
      )}
    </section>
  )
}
