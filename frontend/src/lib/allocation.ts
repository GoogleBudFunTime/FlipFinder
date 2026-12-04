import { z } from 'zod'
import type { Dataset } from './dataset'
import { ledgerTotals, type Ledger } from './ledger'
import { isFreshEvidence, canonicalListingUrl } from './evidence'

const cents = z.number().int().nonnegative().safe()
export const preferencesSchema = z.strictObject({
  version: z.literal(1),
  minimumProfit: cents,
  minimumProfitPerDay: cents,
  maximumPrice: cents,
  maximumExposurePercent: z.number().int().min(1).max(100),
})
export const defaultPreferences = preferencesSchema.parse({
  version: 1,
  minimumProfit: 1000,
  minimumProfitPerDay: 100,
  maximumPrice: 50000,
  maximumExposurePercent: 20,
})
export type Preferences = z.infer<typeof preferencesSchema>
export const preferencesKey = 'flipfinder.preferences.v1'
export function allocation(
  dataset: Dataset,
  ledger: Ledger,
  preferences: Preferences,
) {
  const totals = ledgerTotals(ledger)
  let remaining = totals.cash
  const suppressed = new Set([
    ...ledger.transactions.flatMap((x) =>
      x.kind === 'purchase' && x.url ? [canonicalListingUrl(x.url)] : [],
    ),
    ...ledger.dismissed.map((x) => canonicalListingUrl(x.url)),
  ])
  const candidates = dataset.rankings
    .flatMap((rank) => {
      const item = dataset.listings.find(
        (item) =>
          item.id === rank.listing_id && item.marketplace === rank.marketplace,
      )
      const valuation = dataset.valuations.find(
        (value) =>
          value.listing_id === rank.listing_id &&
          value.marketplace === rank.marketplace,
      )
      if (
        !item ||
        ['blocked', 'error', 'partial'].includes(
          dataset.source_health?.[rank.marketplace] ?? '',
        ) ||
        !valuation ||
        item.availability !== 'active' ||
        !isFreshEvidence(item.observed_on, 7) ||
        !isFreshEvidence(valuation.evidence_as_of, 30) ||
        rank.score_cents === null ||
        rank.score_cents <= 0 ||
        rank.net_profit_cents === null ||
        rank.profit_per_day_cents === null ||
        rank.upfront_cents === null
      )
        return []
      const exceptional =
        valuation.confidence === 'medium' &&
        valuation.verified_sale_count >= 10 &&
        (valuation.selling_days ?? Infinity) <= 7 &&
        rank.net_profit_cents >= rank.upfront_cents / 4
      if (
        [item.url, ...item.aliases].some((url) =>
          suppressed.has(canonicalListingUrl(url)),
        )
      )
        return []
      const exposurePercent = Math.min(
        preferences.maximumExposurePercent,
        exceptional ? 20 : 10,
      )
      const limit = Number(
        (BigInt(totals.bankroll) * BigInt(exposurePercent)) / 100n,
      )
      if (
        item.price_cents > preferences.maximumPrice ||
        rank.net_profit_cents < preferences.minimumProfit ||
        rank.profit_per_day_cents < preferences.minimumProfitPerDay ||
        rank.upfront_cents > totals.cash ||
        rank.upfront_cents > limit
      )
        return []
      return [
        {
          item,
          rank,
          valuation,
          upfrontCents: rank.upfront_cents,
          bankrollPercent: totals.bankroll
            ? (100 * rank.upfront_cents) / totals.bankroll
            : 0,
          exposurePercent,
          cashPercent: totals.cash
            ? (100 * rank.upfront_cents) / totals.cash
            : 0,
        },
      ]
    })
    .sort(
      (a, b) =>
        (b.rank.score_cents ?? 0) - (a.rank.score_cents ?? 0) ||
        a.item.id.localeCompare(b.item.id),
    )
  const suggested = candidates.filter((candidate) => {
    if (candidate.upfrontCents > remaining) return false
    remaining -= candidate.upfrontCents
    return true
  })
  return { totals, candidates, suggested, remaining }
}
