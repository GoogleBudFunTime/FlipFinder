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
    const originalItem = key
      ? dataset?.listings.find((x) =>
          [x.url, ...x.aliases].some((url) => canonicalListingUrl(url) === key),
        )
      : undefined
    const identity =
      purchase.evidenceIdentity ??
      (originalItem?.model && originalItem.category && originalItem.condition
        ? {
            model: originalItem.model,
            category: originalItem.category,
            condition: originalItem.condition,
            specifications: originalItem.specifications ?? {},
          }
        : undefined)
    const match = dataset?.listings
      .flatMap((item) => {
        const sameIdentity =
          identity &&
          item.model?.trim().toLowerCase() ===
            identity.model.trim().toLowerCase() &&
          item.category === identity.category &&
          item.condition === identity.condition &&
          Object.keys(item.specifications ?? {}).length ===
            Object.keys(identity.specifications).length &&
          Object.entries(identity.specifications).every(
            ([key, value]) => item.specifications?.[key] === value,
          )
        if (identity ? !sameIdentity : item !== originalItem) return []
        const valuation = dataset.valuations.find(
          (x) => x.marketplace === item.marketplace && x.listing_id === item.id,
        )
        return valuation &&
          isFreshEvidence(item.observed_on, 7, today) &&
          isFreshEvidence(valuation.evidence_as_of, 30, today) &&
          !['blocked', 'error', 'partial'].includes(
            dataset?.source_health?.[item.marketplace] ?? '',
          ) &&
          valuation.resale_cents !== null &&
          valuation.confidence !== 'insufficient'
          ? [{ item, valuation }]
          : []
      })
      .sort(
        (a, b) =>
          (a.valuation.resale_cents ?? 0) - (b.valuation.resale_cents ?? 0) ||
          a.item.marketplace.localeCompare(b.item.marketplace) ||
          a.item.id.localeCompare(b.item.id),
      )[0]
    const valuation = match?.valuation
    const fresh = !!valuation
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
    const originalProfit = purchase.estimate
      ? purchase.estimate.resale -
        purchase.estimate.acquisitionCost -
        purchase.estimate.sellingCosts
      : null
    const remainingDays = fresh ? (valuation?.selling_days ?? null) : null
    const totalDays =
      remainingDays === null ? null : Math.max(1, heldDays + remainingDays)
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
      originalProfit,
      originalProfitPerDay:
        originalProfit === null || !expected
          ? null
          : Math.floor(originalProfit / expected),
      remainingDays,
      totalDays,
      profitPerDay:
        profit === null ||
        totalDays === null ||
        profit < BigInt(Number.MIN_SAFE_INTEGER) ||
        profit > BigInt(Number.MAX_SAFE_INTEGER)
          ? null
          : Math.floor(Number(profit) / totalDays),
    }
  })
}
