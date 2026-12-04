import { z } from 'zod'

const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const metadata = {
  platform: z.enum(['facebook', 'trademe']).optional(),
  url: z
    .union([
      z.literal(''),
      z.url().refine((value) => {
        const url = new URL(value)
        return (
          url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          [
            'facebook.com',
            'www.facebook.com',
            'trademe.co.nz',
            'www.trademe.co.nz',
          ].includes(url.hostname)
        )
      }, 'Use an HTTPS Facebook Marketplace or Trade Me URL without credentials.'),
    ])
    .optional(),
  notes: z.string().max(5000).optional(),
}
const baseV1 = {
  id: z.string().min(1),
  date: z.iso.date(),
}
const base = { ...baseV1, ...metadata }
const purchaseV2Schema = z.strictObject({
  ...base,
  kind: z.literal('purchase'),
  name: z.string().trim().min(1),
  price: cents,
  delivery: cents,
  repairs: cents,
  other: cents,
})
const purchaseV3Schema = purchaseV2Schema.extend({
  category: z.enum(['camera', 'bicycle', 'other']).optional(),
  preparation: z.enum(['none', 'cleaning']).optional(),
  workMinutes: z.number().int().nonnegative().max(1440).optional(),
})
const estimateSchema = z
  .strictObject({
    recordedAt: z.iso.datetime(),
    resale: cents,
    sellingCosts: cents,
    acquisitionCost: cents,
    repairCost: cents,
    days: z.number().int().positive().max(3650),
    workMinutes: z.number().int().nonnegative().max(1440),
  })
  .refine(
    (value) => value.repairCost <= value.acquisitionCost,
    'Estimated repair cost must be included in acquisition cost.',
  )
  .refine(
    (value) =>
      Number.isSafeInteger(
        value.resale - value.sellingCosts - value.acquisitionCost,
      ),
    'Estimated net profit exceeds safe integer cents.',
  )
export const purchaseCategorySchema = z.enum([
  'camera',
  'bicycle',
  'electronics',
  'computers',
  'gaming',
  'furniture',
  'appliances',
  'tools',
  'sports',
  'garden',
  'musical_equipment',
  'other',
])
const purchaseSchema = purchaseV3Schema.extend({
  category: purchaseCategorySchema.optional(),
  functional: z.boolean().optional(),
  estimate: estimateSchema.optional(),
  evidenceIdentity: z
    .strictObject({
      model: z.string().trim().min(1).max(300),
      category: z.string().trim().min(1).max(100),
      condition: z.enum(['new', 'good', 'fair']),
      specifications: z.record(z.string(), z.string()),
    })
    .optional(),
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
const legacyTransactionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...baseV1,
    kind: z.literal('deposit'),
    amount: cents.positive(),
  }),
  z.strictObject({
    ...baseV1,
    kind: z.literal('withdrawal'),
    amount: cents.positive(),
  }),
  purchaseV2Schema.omit({ platform: true, url: true, notes: true }),
  z.strictObject({
    ...baseV1,
    kind: z.literal('sale'),
    purchaseId: z.string().min(1),
    price: cents,
    fees: cents,
    delivery: cents,
    other: cents,
  }),
])
const legacyLedgerSchema = z.strictObject({
  version: z.literal(1),
  transactions: z.array(legacyTransactionSchema),
})
const ledgerV2Schema = z.strictObject({
  version: z.literal(2),
  transactions: z.array(
    z.discriminatedUnion('kind', [
      transactionSchema.options[0],
      transactionSchema.options[1],
      purchaseV2Schema,
      transactionSchema.options[3],
    ]),
  ),
})
export const ledgerSchema = z.strictObject({
  version: z.literal(7),
  transactions: z.array(transactionSchema),
  dismissed: z.array(
    z.strictObject({ url: metadata.url.unwrap(), title: z.string().min(1) }),
  ),
})
export type Transaction = z.infer<typeof transactionSchema>
export type Purchase = z.infer<typeof purchaseSchema>
export type Ledger = z.infer<typeof ledgerSchema>
export const emptyLedger: Ledger = {
  version: 7,
  transactions: [],
  dismissed: [],
}
// Keep the storage key stable so existing browser ledgers migrate on their next write.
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
  let inventoryCapital = 0
  let purchases = 0
  let revenue = 0
  let completedCount = 0
  let holdingDays = 0
  const completed: {
    purchase: Purchase
    sale: Extract<Transaction, { kind: 'sale' }>
    profit: number
    days: number
  }[] = []
  const timeline: {
    date: string
    bankroll: number
    realisedProfit: number
    completedCount: number
    averageProfitPerDay: number
  }[] = []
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
        inventoryCapital = safe(inventoryCapital + purchaseCost(entry))
        purchases = safe(purchases + purchaseCost(entry))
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
        inventoryCapital = safe(inventoryCapital - purchaseCost(item))
        revenue = safe(revenue + entry.price)
        completedCount++
        const days = Math.max(
          1,
          (Date.parse(entry.date) - Date.parse(item.date)) / 86_400_000,
        )
        holdingDays += days
        completed.push({
          purchase: item,
          sale: entry,
          profit: proceeds - purchaseCost(item),
          days,
        })
        inventory.delete(entry.purchaseId)
        break
      }
    }
    if (cash < 0)
      throw new Error('Not enough available cash on this transaction date.')
    timeline.push({
      date: entry.date,
      bankroll: safe(cash + inventoryCapital),
      realisedProfit,
      completedCount,
      averageProfitPerDay: holdingDays
        ? Math.round(realisedProfit / holdingDays)
        : 0,
    })
  }
  return {
    cash,
    inventoryCapital,
    bankroll: safe(cash + inventoryCapital),
    realisedProfit,
    deposits,
    withdrawals,
    purchases,
    revenue,
    completedCount,
    averageProfit: completedCount
      ? Math.round(realisedProfit / completedCount)
      : 0,
    averageProfitPerDay: holdingDays
      ? Math.round(realisedProfit / holdingDays)
      : 0,
    timeline,
    completed,
    inventory: [...inventory.values()],
    transactions,
  }
}

export function parseLedger(value: unknown): Ledger {
  const legacy = legacyLedgerSchema.safeParse(value)
  const previous = ledgerV2Schema.safeParse(value)
  const v3 = ledgerSchema
    .omit({ dismissed: true })
    .extend({
      version: z.literal(3),
      transactions: z.array(
        z.discriminatedUnion('kind', [
          transactionSchema.options[0],
          transactionSchema.options[1],
          purchaseV3Schema,
          transactionSchema.options[3],
        ]),
      ),
    })
    .safeParse(value)
  const v4 = ledgerSchema
    .omit({ dismissed: true })
    .extend({ version: z.literal(4) })
    .safeParse(value)
  const v5 = ledgerSchema.extend({ version: z.literal(5) }).safeParse(value)
  const v6 = ledgerSchema.extend({ version: z.literal(6) }).safeParse(value)
  const ledger = ledgerSchema.parse(
    legacy.success
      ? { ...legacy.data, version: 7, dismissed: [] }
      : previous.success
        ? { ...previous.data, version: 7, dismissed: [] }
        : v3.success
          ? { ...v3.data, version: 7, dismissed: [] }
          : v4.success
            ? { ...v4.data, version: 7, dismissed: [] }
            : v5.success
              ? { ...v5.data, version: 7 }
              : v6.success
                ? { ...v6.data, version: 7 }
                : value,
  )
  ledgerTotals(ledger)
  return ledger
}

export function loadLedger(): {
  ledger: Ledger
  stored: string | null
  error: string | null
} {
  try {
    const stored = localStorage.getItem(ledgerKey)
    return {
      ledger: stored ? parseLedger(JSON.parse(stored)) : emptyLedger,
      stored,
      error: null,
    }
  } catch {
    return {
      ledger: emptyLedger,
      stored: null,
      error:
        'Saved records could not be read. They have not been overwritten. Restore access to browser storage or recover your backup before recording more activity.',
    }
  }
}

export function editTransaction(
  ledger: Ledger,
  transaction: Transaction,
): Ledger {
  const previous = ledger.transactions.find(
    (entry) => entry.id === transaction.id,
  )
  if (
    !previous ||
    previous.kind !== transaction.kind ||
    (previous.kind === 'sale' &&
      transaction.kind === 'sale' &&
      previous.purchaseId !== transaction.purchaseId) ||
    (previous.kind === 'purchase' &&
      transaction.kind === 'purchase' &&
      JSON.stringify(previous.estimate) !==
        JSON.stringify(transaction.estimate))
  )
    throw new Error(
      'An edit must keep the original transaction type, linked purchase and original estimate.',
    )
  return parseLedger({
    ...ledger,
    transactions: ledger.transactions.map((entry) =>
      entry.id === transaction.id ? transaction : entry,
    ),
  })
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
