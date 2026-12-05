import type { Dataset } from '@/lib/dataset'
import { isFreshEvidence } from '@/lib/evidence'

export type ListingAssessment = {
  state: 'positive' | 'nonpositive' | 'needs-checks' | 'unassessed'
  valuation?: Dataset['valuations'][number]
  rank?: Dataset['rankings'][number]
  reason: string
}

export function listingAssessments(dataset: Dataset, today = new Date()) {
  const values = new Map(
    dataset.valuations.map((value) => [
      `${value.marketplace}:${value.listing_id}`,
      value,
    ]),
  )
  const ranks = new Map(
    dataset.rankings.map((rank) => [
      `${rank.marketplace}:${rank.listing_id}`,
      rank,
    ]),
  )
  return new Map(
    dataset.listings.map((item) => {
      const key = `${item.marketplace}:${item.id}`
      const valuation = values.get(key)
      const rank = ranks.get(key)
      const reason = !isFreshEvidence(item.observed_on, 7, today)
        ? 'Listing observation is expired, future-dated or missing.'
        : ['blocked', 'error'].includes(
              dataset.source_health?.[item.marketplace] ?? '',
            )
          ? 'Source access failed; refresh evidence before assessment.'
          : item.availability !== 'active'
            ? 'Availability is not verified active.'
            : valuation?.resale_cents == null
              ? (valuation?.reason ?? 'No supported resale estimate.')
              : !isFreshEvidence(valuation.evidence_as_of, 30, today)
                ? 'Comparable evidence is expired, future-dated or missing.'
                : rank?.net_profit_cents == null
                  ? (rank?.reason ?? 'Applicable costs have not been assessed.')
                  : [
                        item.delivery_cents,
                        item.selling_delivery_cents,
                        item.fees_cents,
                        item.repair_cents,
                        item.other_cents,
                      ].some((cost) => cost == null)
                    ? 'An applicable acquisition or selling cost is unknown.'
                    : ''
      const state: ListingAssessment['state'] = reason
        ? valuation?.resale_cents == null
          ? 'unassessed'
          : 'needs-checks'
        : (rank?.net_profit_cents ?? 0) > 0
          ? 'positive'
          : 'nonpositive'
      return [key, { state, valuation, rank, reason }] as const
    }),
  )
}
