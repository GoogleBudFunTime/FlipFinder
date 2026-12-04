import { describe, expect, it } from 'vitest'
import { calibration } from './calibration'
import {
  parseLedger,
  emptyLedger,
  editTransaction,
  type Transaction,
} from './ledger'

function fixture(count: number) {
  const transactions: Transaction[] = [
    { id: 'd', kind: 'deposit', date: '2026-12-01', amount: 100000 },
  ]
  for (let i = 0; i < count; i++)
    transactions.push(
      {
        id: `p${i}`,
        kind: 'purchase',
        date: '2026-12-01',
        name: 'Baseline fixture',
        price: 1000,
        delivery: 0,
        repairs: 100,
        other: 0,
        workMinutes: 10,
        estimate: {
          recordedAt: '2026-12-01T00:00:00Z',
          resale: 10000,
          sellingCosts: 0,
          acquisitionCost: 1000,
          repairCost: 0,
          days: 2,
          workMinutes: 5,
        },
      },
      {
        id: `s${i}`,
        kind: 'sale',
        date: '2026-12-04',
        purchaseId: `p${i}`,
        price: i === 4 ? 1000000 : 9000,
        fees: 0,
        delivery: 0,
        other: 0,
      },
    )
  return parseLedger({ version: 4, transactions })
}
describe('private calibration', () => {
  it('leaves sparse and missing baselines uncalibrated', () => {
    expect(calibration(emptyLedger).rows).toEqual([])
    expect(
      calibration(fixture(4)).adjustments.every((item) => item.value === null),
    ).toBe(true)
  })
  it('uses robust conservative median errors across all five metrics', () => {
    const result = calibration(fixture(5))
    expect(result.adjustments.map((item) => item.value)).toEqual([
      -1000, 1, -1100, 5, 100,
    ])
    const missing = fixture(5)
    missing.transactions = missing.transactions.map((item) =>
      item.kind === 'purchase' ? { ...item, workMinutes: undefined } : item,
    )
    expect(
      calibration(missing).adjustments.find((item) => item.unit === 'minutes')
        ?.count,
    ).toBe(0)
  })
  it('retains original estimates through actual edits and rejects rewriting baselines', () => {
    const ledger = fixture(1)
    const purchase = ledger.transactions.find(
      (item) => item.kind === 'purchase',
    )!
    const edited = editTransaction(ledger, { ...purchase, repairs: 500 })
    expect(calibration(edited).rows[0]).toMatchObject({
      estimatedProfit: 9000,
      actualProfit: 7500,
    })
    expect(() =>
      editTransaction(ledger, {
        ...purchase,
        estimate: { ...purchase.estimate!, resale: 20000 },
      }),
    ).toThrow('original estimate')
    expect(parseLedger(JSON.parse(JSON.stringify(ledger)))).toEqual(ledger)
  })
})
