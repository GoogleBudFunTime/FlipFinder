import { ledgerTotals, money, type Ledger } from '@/lib/ledger'

const charts = [
  { key: 'bankroll', title: 'Bankroll', count: false },
  { key: 'realisedProfit', title: 'Realised profit', count: false },
  { key: 'completedCount', title: 'Completed flips', count: true },
  {
    key: 'averageProfitPerDay',
    title: 'Average profit / holding day',
    count: false,
  },
] as const

export function Performance({ ledger }: { ledger: Ledger }) {
  const totals = ledgerTotals(ledger)
  const days = [
    ...new Map(totals.timeline.map((point) => [point.date, point])).values(),
  ]
  return (
    <section
      className="opportunities ledger-section"
      aria-labelledby="performance-title"
    >
      <h2 id="performance-title">Performance over time</h2>
      <p>
        End-of-day balances on transaction dates. Profit per holding day =
        realised profit ÷ total completed-item holding days; same-day flips
        count as one day. Open inventory is excluded. Averages round to the
        nearest cent.
      </p>
      <dl className="ledger-totals performance-totals">
        {Object.entries({
          'Total acquisition costs': money(totals.purchases),
          'Gross sale revenue': money(totals.revenue),
          'Completed flips': String(totals.completedCount),
          'Unsold items': String(totals.inventory.length),
          'Average profit / flip': money(totals.averageProfit),
          'Average profit / holding day': money(totals.averageProfitPerDay),
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!days.length ? (
        <p>
          No performance history yet. Add a deposit, then record actual
          purchases and sales.
        </p>
      ) : (
        <div className="performance-charts">
          {charts.map((chart) => {
            const values = days.map((point) => point[chart.key])
            const min = values.reduce((low, value) => Math.min(low, value), 0)
            const max = values.reduce((high, value) => Math.max(high, value), 0)
            const range = max - min || 1
            const y = (value: number) => 140 - ((value - min) / range) * 120
            const start = Date.parse(days[0].date)
            const duration = Date.parse(days[days.length - 1].date) - start
            const points = days.map((point) => ({
              x: duration
                ? 20 + ((Date.parse(point.date) - start) / duration) * 360
                : 200,
              y: y(point[chart.key]),
            }))
            const format = (value: number) =>
              chart.count ? String(value) : money(value)
            return (
              <figure key={chart.key}>
                <figcaption>
                  {chart.title}
                  <strong>{format(values[values.length - 1])}</strong>
                </figcaption>
                <p className="chart-range">
                  Scale: {format(min)} to {format(max)}
                </p>
                <svg
                  viewBox="0 0 400 160"
                  role="img"
                  aria-label={`${chart.title}: ${format(values[values.length - 1])} on ${days[days.length - 1].date}. Exact values follow in the data table.`}
                >
                  <line
                    x1="20"
                    x2="380"
                    y1={y(0)}
                    y2={y(0)}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                  <polyline
                    points={points
                      .map((point) => `${point.x},${point.y}`)
                      .join(' ')}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="3"
                  />
                  {points.map((point, index) => (
                    <circle
                      key={days[index].date}
                      cx={point.x}
                      cy={point.y}
                      r="4"
                      fill="var(--primary)"
                    />
                  ))}
                </svg>
                <div className="chart-range">
                  <span>{days[0].date}</span>
                  <span>{days[days.length - 1].date}</span>
                </div>
                <details>
                  <summary>View {chart.title.toLowerCase()} data</summary>
                  <table>
                    <caption>{chart.title} by transaction date</caption>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">{chart.count ? 'Count' : '$NZ'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((point) => (
                        <tr key={point.date}>
                          <th scope="row">{point.date}</th>
                          <td>{format(point[chart.key])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </figure>
            )
          })}
        </div>
      )}
    </section>
  )
}
