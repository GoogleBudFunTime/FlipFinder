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
                  {money(purchaseCost(row.purchase))} at cost · original resale{' '}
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
                    {row.suggested === null ? 'Unknown' : money(row.suggested)}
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
            </li>
          ))}
        </ul>
      ) : (
        <p>No inventory yet. Record a purchase after adding available cash.</p>
      )}
    </section>
  )
}
