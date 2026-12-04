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
    expect(result).toHaveLength(14)
    expect(
      result
        .slice(0, 9)
        .every(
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
    expect(missing.version).toBe(7)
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
  it('unlocks the five additions from explicit categories and actual results, preserving backup evidence', () => {
    const categories = [
      'gaming',
      'gaming',
      'gaming',
      'tools',
      'tools',
      'tools',
      'camera',
      'bicycle',
      'electronics',
    ]
    const ledger = parseLedger({
      ...fixture(9),
      transactions: fixture(9).transactions.map((entry) =>
        entry.kind === 'purchase'
          ? {
              ...entry,
              category: categories[Number(entry.id.slice(1))],
              functional: true,
            }
          : entry,
      ),
    })
    const result = achievements(ledger)
    expect(
      result.slice(9).every((entry) => entry.unlockedOn === '2026-12-03'),
    ).toBe(true)
    expect(new Set(result.map((entry) => entry.id)).size).toBe(14)
    expect(
      achievements(parseLedger(JSON.parse(JSON.stringify(ledger)))),
    ).toEqual(result)
    expect(achievements(ledger)).toEqual(result)
    const legacy = parseLedger({ ...fixture(9), version: 6 })
    expect(legacy.version).toBe(7)
    expect(
      achievements(legacy).find((entry) => entry.id === 'breadth')?.progress,
    ).toBe(0)
    expect(
      achievements(
        parseLedger({
          ...ledger,
          transactions: ledger.transactions.map((entry) =>
            entry.kind === 'purchase' ? { ...entry, category: 'other' } : entry,
          ),
        }),
      ).find((entry) => entry.id === 'breadth')?.progress,
    ).toBe(0)
  })
  it('includes seven-day and $NZ100 all-in boundaries, excluding extra costs and break-even results', () => {
    const ledger = parseLedger({
      ...fixture(5),
      transactions: fixture(5).transactions.map((entry) =>
        entry.kind === 'purchase'
          ? { ...entry, price: 9900, delivery: 100 }
          : entry.kind === 'sale'
            ? { ...entry, date: '2026-12-08', price: 10001 }
            : { ...entry, amount: 60000 },
      ),
    })
    expect(
      achievements(ledger).find((entry) => entry.id === 'recycling')
        ?.unlockedOn,
    ).toBe('2026-12-08')
    for (const change of [{ fees: 1 }, { date: '2026-12-09' }]) {
      const changed = editTransaction(ledger, {
        ...ledger.transactions[2],
        ...change,
      })
      expect(
        achievements(changed).find((entry) => entry.id === 'recycling')
          ?.progress,
      ).toBe(4)
      expect(
        achievements(changed).find((entry) => entry.id === 'recycling')
          ?.unlockedOn,
      ).toBeNull()
    }
    const expensive = editTransaction(ledger, {
      ...ledger.transactions[1],
      kind: 'purchase',
      id: 'p0',
      date: '2026-12-01',
      name: 'Recorded item',
      price: 9900,
      delivery: 101,
      repairs: 0,
      other: 0,
    })
    expect(
      achievements(expensive).find((entry) => entry.id === 'recycling')
        ?.progress,
    ).toBe(4)
  })
  it('resets consecutive sales at loss or break-even, uses same-day recorded order and revokes corrected history', () => {
    for (const price of [0, 1000]) {
      const fourAfterReset = editTransaction(fixture(8), {
        id: 's3',
        kind: 'sale',
        purchaseId: 'p3',
        date: '2026-12-03',
        price,
        fees: 0,
        delivery: 0,
        other: 0,
      })
      const locked = achievements(fourAfterReset).find(
        (entry) => entry.id === 'streak',
      )
      expect(locked?.progress).toBe(4)
      expect(locked?.unlockedOn).toBeNull()
      const fiveAfterReset = editTransaction(fixture(9), {
        id: 's3',
        kind: 'sale',
        purchaseId: 'p3',
        date: '2026-12-03',
        price,
        fees: 0,
        delivery: 0,
        other: 0,
      })
      expect(
        achievements(fiveAfterReset).find((entry) => entry.id === 'streak')
          ?.unlockedOn,
      ).toBe('2026-12-03')
    }
    const earnedThenLoss = editTransaction(fixture(6), {
      id: 's5',
      kind: 'sale',
      purchaseId: 'p5',
      date: '2026-12-03',
      price: 0,
      fees: 0,
      delivery: 0,
      other: 0,
    })
    expect(
      achievements(earnedThenLoss).find((entry) => entry.id === 'streak')
        ?.unlockedOn,
    ).toBe('2026-12-03')
    const corrected = editTransaction(earnedThenLoss, {
      id: 's2',
      kind: 'sale',
      purchaseId: 'p2',
      date: '2026-12-03',
      price: 1000,
      fees: 0,
      delivery: 0,
      other: 0,
    })
    expect(
      achievements(corrected).find((entry) => entry.id === 'streak')
        ?.unlockedOn,
    ).toBeNull()
  })
})
