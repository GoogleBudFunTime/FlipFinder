import { z } from 'zod'

const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const base = {
  id: z.string().min(1),
  date: z.iso.date(),
}
const purchaseSchema = z.strictObject({
  ...base,
  kind: z.literal('purchase'),
  name: z.string().trim().min(1),
  price: cents,
  delivery: cents,
  repairs: cents,
  other: cents,
})
export const transactionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...base,
    kind: z.literal('deposit'),
    amount: cents.positive(),
  }),
  z.strictObject({
    ...base,
    kind: z.literal('withdrawal'),
    amount: cents.positive(),
  }),
  purchaseSchema,
  z.strictObject({
    ...base,
    kind: z.literal('sale'),
    purchaseId: z.string().min(1),
    price: cents,
    fees: cents,
    delivery: cents,
    other: cents,
  }),
])
export const ledgerSchema = z.strictObject({
  version: z.literal(1),
  transactions: z.array(transactionSchema),
})
export type Transaction = z.infer<typeof transactionSchema>
export type Purchase = z.infer<typeof purchaseSchema>
export type Ledger = z.infer<typeof ledgerSchema>
export const emptyLedger: Ledger = { version: 1, transactions: [] }
export const ledgerKey = 'flipfinder.ledger.v1'

function safe(value: number): number {
  if (!Number.isSafeInteger(value))
    throw new Error('The balance exceeds the supported money range.')
  return value
}

export function purchaseCost(item: Purchase): number {
  return safe(item.price + item.delivery + item.repairs + item.other)
}

export function ledgerTotals(ledger: Ledger) {
  let cash = 0
  let realisedProfit = 0
  let deposits = 0
  let withdrawals = 0
  const ids = new Set<string>()
  const inventory = new Map<string, Purchase>()
  const transactions = [...ledger.transactions].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  for (const entry of transactions) {
    if (ids.has(entry.id))
      throw new Error('This transaction has already been recorded.')
    ids.add(entry.id)
    switch (entry.kind) {
      case 'deposit':
        cash = safe(cash + entry.amount)
        deposits = safe(deposits + entry.amount)
        break
      case 'withdrawal':
        cash = safe(cash - entry.amount)
        withdrawals = safe(withdrawals + entry.amount)
        break
      case 'purchase':
        cash = safe(cash - purchaseCost(entry))
        inventory.set(entry.id, entry)
        break
      case 'sale': {
        const item = inventory.get(entry.purchaseId)
        if (!item)
          throw new Error(
            'A sale needs an unsold purchase dated on or before the sale.',
          )
        const proceeds = safe(
          entry.price - entry.fees - entry.delivery - entry.other,
        )
        cash = safe(cash + proceeds)
        realisedProfit = safe(realisedProfit + proceeds - purchaseCost(item))
        inventory.delete(entry.purchaseId)
        break
      }
    }
    if (cash < 0)
      throw new Error('Not enough available cash on this transaction date.')
  }
  const inventoryCapital = [...inventory.values()].reduce(
    (total, item) => safe(total + purchaseCost(item)),
    0,
  )
  return {
    cash,
    inventoryCapital,
    bankroll: safe(cash + inventoryCapital),
    realisedProfit,
    deposits,
    withdrawals,
    inventory: [...inventory.values()],
    transactions,
  }
}

export function parseLedger(value: unknown): Ledger {
  const ledger = ledgerSchema.parse(value)
  ledgerTotals(ledger)
  return ledger
}

export function addTransaction(
  ledger: Ledger,
  transaction: Transaction,
): Ledger {
  return parseLedger({
    ...ledger,
    transactions: [...ledger.transactions, transaction],
  })
}

export function parseMoney(value: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
    throw new Error(
      'Enter a non-negative $NZ amount with no more than two decimal places.',
    )
  const [dollars, fraction = ''] = value.trim().split('.')
  return safe(Number(dollars) * 100 + Number(fraction.padEnd(2, '0')))
}

export function money(value: number): string {
  return `$NZ${(value / 100).toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
