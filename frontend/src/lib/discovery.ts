import {
  allocation,
  allocationPolicy,
  allocationScore,
  type Preferences,
} from './allocation'
import { isFreshEvidence } from './evidence'
import {
  addTransaction,
  parseLedger,
  purchaseCost,
  ledgerTotals,
  type Ledger,
  type Purchase,
  purchaseCategorySchema,
} from './ledger'
export type Opportunity = ReturnType<typeof allocation>['candidates'][number]
export type Sort =
  | 'score'
  | 'profit'
  | 'price'
  | 'category'
  | 'source'
  | 'time'
  | 'exposure'
  | 'confidence'
export function filterOpportunities(
  items: Opportunity[],
  filters: {
    query: string
    category: string
    source: string
    confidence: string
    maximumDays: number
    maximumExposure: number
    sort: Sort
  },
) {
  return items
    .filter(
      ({ item, valuation, bankrollPercent }) =>
        item.title.toLowerCase().includes(filters.query.toLowerCase()) &&
        (!filters.category || item.category === filters.category) &&
        (!filters.source || item.marketplace === filters.source) &&
        (!filters.confidence || valuation.confidence === filters.confidence) &&
        (valuation.selling_days ?? Infinity) <= filters.maximumDays &&
        bankrollPercent <= filters.maximumExposure,
    )
    .sort((a, b) => {
      switch (filters.sort) {
        case 'profit':
          return (b.rank.net_profit_cents ?? 0) - (a.rank.net_profit_cents ?? 0)
        case 'price':
          return a.item.price_cents - b.item.price_cents
        case 'category':
          return (a.item.category ?? '').localeCompare(b.item.category ?? '')
        case 'source':
          return a.item.marketplace.localeCompare(b.item.marketplace)
        case 'time':
          return (
            (a.valuation.selling_days ?? Infinity) -
            (b.valuation.selling_days ?? Infinity)
          )
        case 'exposure':
          return a.upfrontCents - b.upfrontCents
        case 'confidence':
          return b.valuation.confidence.localeCompare(a.valuation.confidence)
        default:
          return (
            allocationScore(
              b.rank.score_cents ?? 0,
              b.exposurePercent,
              b.bankrollPercent,
            ) -
              allocationScore(
                a.rank.score_cents ?? 0,
                a.exposurePercent,
                a.bankrollPercent,
              ) ||
            a.item.marketplace.localeCompare(b.item.marketplace) ||
            a.item.id.localeCompare(b.item.id)
          )
      }
    })
}
export function confirmPurchase(
  ledger: Ledger,
  candidate: Opportunity,
  actual: Pick<Purchase, 'date' | 'price' | 'delivery' | 'repairs' | 'other'>,
  preferences: Preferences,
): Ledger {
  if (
    ledger.transactions.some(
      (x) => x.kind === 'purchase' && x.url === candidate.item.url,
    )
  )
    throw new Error('This listing is already recorded as bought.')
  const item = candidate.item
  const category = purchaseCategorySchema.safeParse(
    item.category === 'cameras'
      ? 'camera'
      : item.category === 'bicycles'
        ? 'bicycle'
        : item.category,
  )
  const transaction: Purchase = {
    id: crypto.randomUUID(),
    kind: 'purchase',
    name: item.title,
    url: item.url,
    platform: item.marketplace,
    ...(category.success ? { category: category.data } : {}),
    ...(candidate.valuation.category_qualified === true
      ? { functional: true }
      : {}),
    ...(item.model &&
    item.category &&
    (item.condition === 'new' ||
      item.condition === 'good' ||
      item.condition === 'fair')
      ? {
          evidenceIdentity: {
            model: item.model,
            category: item.category,
            condition: item.condition,
            specifications: item.specifications ?? {},
          },
        }
      : {}),
    ...actual,
  }
  const cost = purchaseCost(transaction)
  const net =
    (candidate.rank.net_profit_cents ?? 0) - (cost - candidate.upfrontCents)
  const days = candidate.valuation.selling_days
  const balance = ledgerTotals(ledger)
  const policy = allocationPolicy(
    candidate.valuation,
    net,
    cost,
    balance.bankroll,
    preferences.maximumExposurePercent,
  )
  const limit = policy.allocationCents
  if (
    cost > balance.cash ||
    policy.exposurePercent === 0 ||
    !isFreshEvidence(item.observed_on, 7) ||
    !isFreshEvidence(candidate.valuation.evidence_as_of, 30) ||
    cost > limit ||
    actual.price > preferences.maximumPrice ||
    net < preferences.minimumProfit ||
    days === null ||
    net / days < preferences.minimumProfitPerDay
  )
    throw new Error(
      'Actual costs exceed your cash, exposure or profit limits. Review this purchase before recording it.',
    )
  if (
    candidate.valuation.resale_cents !== null &&
    days !== null &&
    item.repair_cents != null &&
    item.fees_cents != null &&
    item.selling_delivery_cents != null
  )
    transaction.estimate = {
      recordedAt: new Date().toISOString(),
      resale: candidate.valuation.resale_cents,
      sellingCosts: item.fees_cents + item.selling_delivery_cents,
      acquisitionCost: candidate.upfrontCents,
      repairCost: item.repair_cents,
      days,
      workMinutes: item.work_minutes ?? 0,
    }
  return addTransaction(ledger, transaction)
}
export function dismiss(
  ledger: Ledger,
  item: { url: string; title: string },
): Ledger {
  return parseLedger({
    ...ledger,
    dismissed: [
      ...ledger.dismissed.filter((x) => x.url !== item.url),
      { url: item.url, title: item.title },
    ],
  })
}
