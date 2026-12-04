import { describe, expect, it } from 'vitest'
import { achievements } from './achievements'
import {
  emptyLedger,
  parseLedger,
  editTransaction,
  type Transaction,
} from './ledger'

function fixture(count: number) {
  const transactions: Transaction[] = [
    { id: 'd', kind: 'deposit', date: '2026-12-01', amount: 50000 },
  ]
  for (let index = 0; index < count; index++) {
    transactions.push(
      {
        id: `p${index}`,
        kind: 'purchase',
        date: '2026-12-01',
        name: 'Recorded item',
        price: 1000,
        delivery: 0,
        repairs: 0,
        other: 0,
        category: index < 3 ? 'camera' : 'bicycle',
        preparation: 'cleaning',
        workMinutes: 10,
      },
      {
        id: `s${index}`,
        kind: 'sale',
        date: '2026-12-03',
        purchaseId: `p${index}`,
        price: 11000,
        fees: 0,
        delivery: 0,
        other: 0,
      },
    )
  }
  return parseLedger({ version: 3, transactions })
}
describe('objective milestones', () => {
  it('keeps empty and deposit-only records locked', () => {
    expect(
      achievements(emptyLedger).every(
        (item) => !item.unlockedOn && item.progress === 0,
      ),
    ).toBe(true)
    expect(
      achievements(
        parseLedger({
          version: 3,
          transactions: [
            { id: 'd', kind: 'deposit', date: '2026-12-01', amount: 9999999 },
          ],
        }),
      ).every((item) => !item.unlockedOn),
    ).toBe(true)
  })
  it('unlocks each unique milestone at the first qualifying date with full costs', () => {
    const result = achievements(fixture(10))
    expect(result).toHaveLength(9)
    expect(
      result.every(
        (item) =>
          item.unlockedOn === '2026-12-03' && item.progress === item.target,
      ),
    ).toBe(true)
    expect(achievements(fixture(10))).toEqual(result)
    const expensive = editTransaction(fixture(1), {
      ...fixture(1).transactions[1],
      kind: 'purchase',
      id: 'p0',
      name: 'Item',
      date: '2026-12-01',
      price: 1000,
      delivery: 2000,
      repairs: 0,
      other: 0,
    })
    expect(
      achievements(expensive).find((item) => item.id === 'bargain')?.unlockedOn,
    ).toBeNull()
  })
  it('recalculates edits, never guesses categories/effort, and ignores unprofitable speed', () => {
    const original = fixture(1)
    const corrected = editTransaction(original, {
      id: 's0',
      kind: 'sale',
      date: '2026-12-03',
      purchaseId: 'p0',
      price: 0,
      fees: 0,
      delivery: 0,
      other: 0,
    })
    expect(
      achievements(corrected).find((item) => item.id === 'first')?.unlockedOn,
    ).toBeNull()
    expect(
      achievements(corrected).find((item) => item.id === 'speed')?.progress,
    ).toBe(0)
    const missing = parseLedger({
      version: 2,
      transactions: original.transactions.map((entry) =>
        entry.kind === 'purchase'
          ? {
              id: entry.id,
              kind: entry.kind,
              date: entry.date,
              name: entry.name,
              price: entry.price,
              delivery: entry.delivery,
              repairs: entry.repairs,
              other: entry.other,
            }
          : entry,
      ),
    })
    expect(missing.version).toBe(3)
    expect(
      achievements(missing)
        .filter((item) => ['camera', 'cleaning'].includes(item.id))
        .every((item) => item.progress === 0),
    ).toBe(true)
    expect(() =>
      parseLedger({
        ...original,
        transactions: original.transactions.map((entry) =>
          entry.kind === 'purchase' ? { ...entry, workMinutes: -1 } : entry,
        ),
      }),
    ).toThrow()
  })
})
