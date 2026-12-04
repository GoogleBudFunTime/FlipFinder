import { describe, expect, it } from 'vitest'
import {
  addTransaction,
  editTransaction,
  emptyLedger,
  ledgerTotals,
  parseLedger,
  parseMoney,
  type Ledger,
  type Transaction,
} from './ledger'

const deposit: Transaction = {
  id: 'd',
  date: '2026-12-01',
  kind: 'deposit',
  amount: 30000,
}
const purchase: Transaction = {
  id: 'p',
  date: '2026-12-02',
  kind: 'purchase',
  name: 'Camera',
  price: 20000,
  delivery: 0,
  repairs: 0,
  other: 0,
}
const sale: Transaction = {
  id: 's',
  date: '2026-12-03',
  kind: 'sale',
  purchaseId: 'p',
  price: 26000,
  fees: 1000,
  delivery: 0,
  other: 0,
}
function ledger(...transactions: Transaction[]): Ledger {
  return transactions.reduce(addTransaction, emptyLedger)
}

describe('local ledger', () => {
  it('preserves bankroll at purchase and realises the $NZ300 example once', () => {
    expect(ledgerTotals(ledger(deposit, purchase))).toMatchObject({
      cash: 10000,
      inventoryCapital: 20000,
      bankroll: 30000,
      realisedProfit: 0,
    })
    expect(ledgerTotals(ledger(deposit, purchase, sale))).toMatchObject({
      cash: 35000,
      inventoryCapital: 0,
      bankroll: 35000,
      realisedProfit: 5000,
    })
    expect(() =>
      ledger(deposit, purchase, sale, { ...sale, id: 's2' }),
    ).toThrow('unsold purchase')
  })
  it('capitalises all acquisition costs and deducts each sale cost once', () => {
    const bought = {
      ...purchase,
      price: 15000,
      delivery: 500,
      repairs: 300,
      other: 200,
    }
    const sold = { ...sale, price: 20000, fees: 600, delivery: 400, other: 100 }
    expect(ledgerTotals(ledger(deposit, bought, sold))).toMatchObject({
      cash: 32900,
      realisedProfit: 2900,
      bankroll: 32900,
    })
  })
  it('does not treat deposits or withdrawals as profit', () => {
    expect(
      ledgerTotals(
        ledger(deposit, {
          id: 'w',
          date: '2026-12-04',
          kind: 'withdrawal',
          amount: 10000,
        }),
      ),
    ).toMatchObject({
      bankroll: 20000,
      realisedProfit: 0,
      deposits: 30000,
      withdrawals: 10000,
    })
  })
  it('rejects insufficient cash, duplicate actions and retroactive insolvency', () => {
    expect(() => ledger(purchase)).toThrow('cash')
    expect(() => ledger(deposit, deposit)).toThrow('already')
    expect(() => ledger(deposit, { ...purchase, delivery: 11000 })).toThrow(
      'cash',
    )
    expect(() => ledger(deposit, { ...purchase, date: '2026-11-30' })).toThrow(
      'cash',
    )
    expect(() =>
      ledger(deposit, {
        id: 'w',
        date: '2026-12-04',
        kind: 'withdrawal',
        amount: 30001,
      }),
    ).toThrow('cash')
  })
  it('supports losses and zero sales without inventing unrealised profit', () => {
    expect(
      ledgerTotals(
        ledger(deposit, purchase, { ...sale, price: 0, fees: 1000 }),
      ),
    ).toMatchObject({ cash: 9000, realisedProfit: -21000, inventoryCapital: 0 })
  })
  it('validates imported/storage boundaries and safe integer arithmetic', () => {
    for (const amount of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
      expect(() =>
        parseLedger({ version: 1, transactions: [{ ...deposit, amount }] }),
      ).toThrow()
    expect(() => parseLedger({ version: 99, transactions: [] })).toThrow()
    expect(() =>
      ledger(
        { ...deposit, amount: Number.MAX_SAFE_INTEGER },
        { ...deposit, id: 'd2' },
      ),
    ).toThrow('range')
    expect(() =>
      parseLedger({ ...emptyLedger, secret: 'unexpected' }),
    ).toThrow()
  })
  it('parses exact decimal cents and rejects rounding and exponent notation', () => {
    expect(parseMoney('19.99')).toBe(1999)
    expect(parseMoney('0.1')).toBe(10)
    for (const value of ['1.001', '-1', '1e3', '', 'NaN', '9007199254740992'])
      expect(() => parseMoney(value)).toThrow()
  })
  it('replays edits without double-crediting sales or allowing historical insolvency', () => {
    const original = ledger(deposit, purchase, sale)
    const edited = editTransaction(original, {
      ...sale,
      price: 27000,
      notes: 'Corrected actual sale',
    })
    expect(ledgerTotals(edited)).toMatchObject({
      cash: 36000,
      realisedProfit: 6000,
    })
    expect(edited.transactions).toHaveLength(3)
    expect(() =>
      editTransaction(original, { ...purchase, price: 31000 }),
    ).toThrow('cash')
    expect(() =>
      editTransaction(original, { ...sale, date: '2026-12-01' }),
    ).toThrow('unsold')
    expect(ledgerTotals(original).cash).toBe(35000)
  })
  it('round trips v2 backups and migrates v1 without inventing metadata', () => {
    const original = ledger(
      deposit,
      {
        ...purchase,
        platform: 'trademe',
        url: 'https://www.trademe.co.nz/a/listing/123',
        notes: 'Actual costs',
      },
      sale,
    )
    expect(parseLedger(JSON.parse(JSON.stringify(original)))).toEqual(original)
    const migrated = parseLedger({
      version: 1,
      transactions: [deposit, purchase, sale],
    })
    expect(migrated.version).toBe(6)
    expect(migrated.transactions[1]).toEqual(purchase)
    expect(ledgerTotals(migrated).realisedProfit).toBe(5000)
    expect(() =>
      parseLedger({
        ...original,
        transactions: [{ ...purchase, url: 'javascript:alert(1)' }],
      }),
    ).toThrow()
  })
  it('calculates performance using completed holding days and includes losses', () => {
    expect(ledgerTotals(emptyLedger)).toMatchObject({
      purchases: 0,
      revenue: 0,
      completedCount: 0,
      averageProfit: 0,
      averageProfitPerDay: 0,
      timeline: [],
    })
    const sameDay = ledger(deposit, purchase, { ...sale, date: purchase.date })
    expect(ledgerTotals(sameDay)).toMatchObject({
      purchases: 20000,
      revenue: 26000,
      completedCount: 1,
      averageProfit: 5000,
      averageProfitPerDay: 5000,
    })
    const delayedLoss = ledger(deposit, purchase, {
      ...sale,
      date: '2026-12-04',
      price: 19000,
    })
    expect(ledgerTotals(delayedLoss)).toMatchObject({
      completedCount: 1,
      realisedProfit: -2000,
      averageProfit: -2000,
      averageProfitPerDay: -1000,
    })
    expect(ledgerTotals(delayedLoss).timeline.at(-1)).toMatchObject({
      date: '2026-12-04',
      bankroll: 28000,
      realisedProfit: -2000,
      completedCount: 1,
      averageProfitPerDay: -1000,
    })
    expect(ledgerTotals(ledger(deposit, purchase)).averageProfitPerDay).toBe(0)
  })
})
