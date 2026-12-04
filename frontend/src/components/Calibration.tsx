import { calibration } from '@/lib/calibration'
import { money, type Ledger } from '@/lib/ledger'

export function Calibration({ ledger }: { ledger: Ledger }) {
  const result = calibration(ledger)
  return (
    <section
      className="opportunities ledger-section"
      aria-labelledby="calibration-title"
    >
      <h2 id="calibration-title">Estimate vs actual</h2>
      <p>
        Private manual baselines stay frozen when actual costs or outcomes are
        corrected. No outcomes are uploaded. Advisory adjustments use the median
        error after at least five recorded outcomes per metric; sparse evidence
        gives no adjustment. A single extreme result cannot dominate the median.
        These summaries never raise resale/profit estimates or shorten
        time/effort, and do not automatically change any recommendation.
      </p>
      <ul className="record-list">
        {result.adjustments.map((item) => (
          <li key={item.name}>
            <strong>{item.name}</strong>
            <span>
              {item.count} {item.count === 1 ? 'outcome' : 'outcomes'} ·{' '}
              {item.value === null
                ? 'Not enough evidence (need 5)'
                : `${item.value > 0 ? '+' : ''}${item.unit === 'money' ? money(item.value) : `${item.value} ${item.unit}`} advisory adjustment`}
            </span>
          </li>
        ))}
      </ul>
      {!result.rows.length ? (
        <p>
          No completed flips with original estimates yet. Record a baseline when
          adding a new purchase.
        </p>
      ) : (
        <ul className="record-list">
          {result.rows.map((row) => (
            <li key={row.id}>
              <strong>{row.name}</strong>
              <div>
                <p>
                  Baseline captured {row.recordedAt.slice(0, 10)} · sold{' '}
                  {row.date}
                </p>
                <p>
                  Resale {money(row.estimatedResale)} →{' '}
                  {money(row.actualResale)} · profit{' '}
                  {money(row.estimatedProfit)} → {money(row.actualProfit)}
                </p>
                <p>
                  Holding {row.estimatedDays} → {row.actualDays} days ·
                  preparation {row.estimatedMinutes} →{' '}
                  {row.actualMinutes ?? 'unknown'} minutes · materials{' '}
                  {money(row.estimatedRepair)} → {money(row.actualRepair)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
