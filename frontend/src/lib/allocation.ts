import { z } from 'zod'
import { type Dataset, valuationSchema } from './dataset'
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
export function allocationPolicy(
  valuation: z.infer<typeof valuationSchema>,
  netProfit: number,
  upfront: number,
  bankroll: number,
  maximumPercent: number,
) {
  const days = valuation.selling_days
  const support =
    valuation.confidence === 'medium'
      ? Math.min(1, valuation.verified_sale_count / 10)
      : valuation.confidence === 'low'
        ? Math.min(1, valuation.asking_count / 10) / 4
        : 0
  const speed = days ? Math.min(1, 7 / days) : 0
  const returnWeight =
    upfront > 0
      ? Math.min(1, Math.max(0, netProfit / upfront) * 2)
      : netProfit > 0
        ? 1
        : 0
  const dailyWeight =
    days && bankroll > 0
      ? Math.min(1, Math.max(0, netProfit / days) / (bankroll / 100))
      : 0
  const percent =
    days &&
    netProfit > 0 &&
    support > 0 &&
    valuation.category_qualified !== false
      ? Math.min(
          maximumPercent,
          Math.floor(2 + 18 * support * speed * returnWeight * dailyWeight),
        )
      : 0
  return {
    exposurePercent: percent,
    allocationCents: Number((BigInt(bankroll) * BigInt(percent)) / 100n),
    allocationReason: `${percent}% policy ceiling: ${valuation.confidence} confidence, ${valuation.verified_sale_count} sales / ${valuation.asking_count} asks, ${days ?? 'unknown'} selling days; net return and daily return relative to bankroll reduce or raise exposure. Heuristic, not a measured sale probability.`,
  }
}
export function allocationScore(
  score: number,
  percent: number,
  bankrollPercent: number,
) {
  return (score * percent) / (1 + bankrollPercent / 100)
}
export function allocation(
  dataset: Dataset,
  ledger: Ledger,
  preferences: Preferences,
) {
  const totals = ledgerTotals(ledger)
  let remaining = totals.cash
  const excluded: {
    title: string
    marketplace: string
    id: string
    reason: string
  }[] = []
  const suppressed = new Set([
    ...ledger.transactions.flatMap((x) =>
      x.kind === 'purchase' && x.url ? [canonicalListingUrl(x.url)] : [],
    ),
    ...ledger.dismissed.map((x) => canonicalListingUrl(x.url)),
  ])
  const candidates = dataset.rankings
    .flatMap((rank) => {
      const exclude = (title: string, reason: string) => {
        excluded.push({
          title,
          marketplace: rank.marketplace,
          id: rank.listing_id,
          reason,
        })
        return []
      }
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
        return exclude(
          item?.title ?? rank.listing_id,
          'Unavailable, stale/failed source or unsupported full-cost valuation/ranking evidence.',
        )
      if (
        [item.url, ...item.aliases].some((url) =>
          suppressed.has(canonicalListingUrl(url)),
        )
      )
        return exclude(
          item.title,
          'Already bought or privately dismissed, including matched cross-post aliases.',
        )
      const policy = allocationPolicy(
        valuation,
        rank.net_profit_cents,
        rank.upfront_cents,
        totals.bankroll,
        preferences.maximumExposurePercent,
      )
      if (
        dataset.discovery_summary &&
        !dataset.discovery_summary.shortlist.some(
          (entry) =>
            entry.marketplace === item.marketplace &&
            entry.listing_id === item.id,
        )
      )
        return exclude(
          item.title,
          'Not in this publication’s best 100 supported fresh candidates; retained history is not a new daily opportunity.',
        )
      const limit = Math.min(totals.cash, policy.allocationCents)
      if (
        item.price_cents > preferences.maximumPrice ||
        rank.net_profit_cents < preferences.minimumProfit ||
        rank.profit_per_day_cents < preferences.minimumProfitPerDay ||
        rank.upfront_cents > totals.cash ||
        rank.upfront_cents > limit ||
        policy.exposurePercent === 0
      )
        return exclude(
          item.title,
          rank.upfront_cents > totals.cash
            ? 'Full upfront cost exceeds available cash; inventory is not spendable.'
            : rank.upfront_cents > limit || policy.exposurePercent === 0
              ? `Full upfront cost exceeds the opportunity-dependent ${policy.exposurePercent}% exposure ceiling (or evidence is insufficient).`
              : 'Below your minimum profit/profit-day or above your maximum purchase price.',
        )
      return [
        {
          item,
          rank,
          valuation,
          upfrontCents: rank.upfront_cents,
          bankrollPercent: totals.bankroll
            ? (100 * rank.upfront_cents) / totals.bankroll
            : 0,
          ...policy,
          allocationCents: limit,
          cashPercent: totals.cash
            ? (100 * rank.upfront_cents) / totals.cash
            : 0,
        },
      ]
    })
    .sort(
      (a, b) =>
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
        a.item.id.localeCompare(b.item.id),
    )
  const suggested = candidates.filter((candidate) => {
    if (candidate.upfrontCents > remaining) return false
    remaining -= candidate.upfrontCents
    return true
  })
  return { totals, candidates, suggested, remaining, excluded }
}
