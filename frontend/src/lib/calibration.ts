import { ledgerTotals, type Ledger } from './ledger'

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : sorted[middle - 1] / 2 + sorted[middle] / 2
}
export function calibration(ledger: Ledger) {
  const rows = ledgerTotals(ledger).completed.flatMap((item) => {
    const estimate = item.purchase.estimate
    if (!estimate) return []
    return [
      {
        id: item.purchase.id,
        name: item.purchase.name,
        date: item.sale.date,
        recordedAt: estimate.recordedAt,
        estimatedResale: estimate.resale,
        actualResale: item.sale.price,
        estimatedDays: estimate.days,
        actualDays: item.days,
        estimatedProfit:
          estimate.resale - estimate.sellingCosts - estimate.acquisitionCost,
        actualProfit: item.profit,
        estimatedMinutes: estimate.workMinutes,
        actualMinutes: item.purchase.workMinutes ?? null,
        estimatedRepair: estimate.repairCost,
        actualRepair: item.purchase.repairs,
      },
    ]
  })
  function adjustment(values: number[], direction: 'down' | 'up') {
    return {
      count: values.length,
      value:
        values.length < 5
          ? null
          : direction === 'down'
            ? Math.min(0, Math.round(median(values)))
            : Math.max(0, Math.round(median(values))),
    }
  }
  return {
    rows,
    adjustments: [
      {
        name: 'Resale',
        unit: 'money',
        ...adjustment(
          rows.map((row) => row.actualResale - row.estimatedResale),
          'down',
        ),
      },
      {
        name: 'Holding time',
        unit: 'days',
        ...adjustment(
          rows.map((row) => row.actualDays - row.estimatedDays),
          'up',
        ),
      },
      {
        name: 'Net profit',
        unit: 'money',
        ...adjustment(
          rows.map((row) => row.actualProfit - row.estimatedProfit),
          'down',
        ),
      },
      {
        name: 'Preparation effort',
        unit: 'minutes',
        ...adjustment(
          rows.flatMap((row) =>
            row.actualMinutes === null
              ? []
              : [row.actualMinutes - row.estimatedMinutes],
          ),
          'up',
        ),
      },
      {
        name: 'Repair / materials',
        unit: 'money',
        ...adjustment(
          rows.map((row) => row.actualRepair - row.estimatedRepair),
          'up',
        ),
      },
    ],
  }
}
