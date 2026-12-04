import type { Dataset } from '@/lib/dataset'
import { canonicalListingUrl, isFreshEvidence } from '@/lib/evidence'
import { ledgerTotals, purchaseCost, type Ledger } from '@/lib/ledger'

export function inventoryAgeing(
  ledger: Ledger,
  dataset: Dataset | null,
  today = new Date(),
) {
  const day = today.toISOString().slice(0, 10)
  return ledgerTotals(ledger).inventory.map((purchase) => {
    const heldDays = Math.max(
      0,
      Math.floor((Date.parse(day) - Date.parse(purchase.date)) / 86400000),
    )
    const expected = purchase.estimate?.days
    const stage = !expected
      ? 'No original time estimate'
      : heldDays > expected * 2
        ? 'Long-held'
        : heldDays >= expected
          ? 'Overdue'
          : heldDays >= Math.ceil(expected * 0.75)
            ? 'Approaching'
            : 'Recent'
    const key = canonicalListingUrl(purchase.url ?? '')
    const item = key
      ? dataset?.listings.find((x) =>
          [x.url, ...x.aliases].some((url) => canonicalListingUrl(url) === key),
        )
      : undefined
    const valuation = item
      ? dataset?.valuations.find(
          (x) => x.marketplace === item.marketplace && x.listing_id === item.id,
        )
      : undefined
    const fresh = !!(
      item &&
      valuation &&
      item.availability === 'active' &&
      isFreshEvidence(item.observed_on, 7, today) &&
      isFreshEvidence(valuation.evidence_as_of, 30, today) &&
      !['blocked', 'error', 'partial'].includes(
        dataset?.source_health?.[item.marketplace] ?? '',
      ) &&
      valuation.resale_cents !== null
    )
    const discount = stage === 'Long-held' ? 80 : stage === 'Overdue' ? 90 : 100
    const current =
      fresh &&
      valuation?.resale_cents !== null &&
      valuation?.resale_cents !== undefined
        ? valuation.resale_cents
        : null
    const base =
      current === null
        ? null
        : Math.min(current, purchase.estimate?.resale ?? current)
    const suggested =
      base === null ? null : Number((BigInt(base) * BigInt(discount)) / 100n)
    const profit =
      suggested !== null && purchase.estimate
        ? BigInt(suggested) -
          BigInt(purchaseCost(purchase)) -
          BigInt(purchase.estimate.sellingCosts)
        : null
    return {
      purchase,
      heldDays,
      stage,
      valuation,
      fresh,
      suggested,
      profit:
        profit !== null &&
        profit >= BigInt(Number.MIN_SAFE_INTEGER) &&
        profit <= BigInt(Number.MAX_SAFE_INTEGER)
          ? Number(profit)
          : null,
      discount,
    }
  })
}
