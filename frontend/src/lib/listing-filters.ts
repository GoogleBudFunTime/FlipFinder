import type { Dataset } from '@/lib/dataset'
import { isFreshEvidence } from '@/lib/evidence'
import type { ListingAssessment } from '@/lib/listing-assessment'

export type ListingFilters = {
  query: string
  category: string
  source: string
  availability: string
  freshness: string
  minimumPrice: number | null
  maximumPrice: number | null
  sort: string
  assessment?: string
  minimumProfit?: number | null
  minimumReturn?: number | null
}

export function filterListings(
  listings: Dataset['listings'],
  filters: ListingFilters,
  today = new Date(),
  assessments?: Map<string, ListingAssessment>,
) {
  const terms = filters.query
    .toLocaleLowerCase('en-NZ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return listings
    .filter((item) => {
      const text = [
        item.title,
        item.description,
        item.model,
        item.category,
        item.location,
        ...Object.entries(item.specifications ?? {}).flat(),
      ]
        .join(' ')
        .toLocaleLowerCase('en-NZ')
      const fresh = isFreshEvidence(item.observed_on, 7, today)
      const assessment = assessments?.get(`${item.marketplace}:${item.id}`)
      const net =
        assessment?.state === 'positive' || assessment?.state === 'nonpositive'
          ? assessment.rank?.net_profit_cents
          : null
      const upfront = assessment?.rank?.upfront_cents
      return (
        (!filters.assessment || filters.assessment === assessment?.state) &&
        (filters.minimumProfit == null ||
          (net != null && net >= filters.minimumProfit)) &&
        (filters.minimumReturn == null ||
          (net != null &&
            upfront != null &&
            (upfront > 0 || net > 0) &&
            net >= 0 &&
            BigInt(net) * 100n >=
              BigInt(upfront) * BigInt(filters.minimumReturn))) &&
        terms.every((term) => text.includes(term)) &&
        (!filters.category ||
          (item.category ?? 'uncategorised') === filters.category) &&
        (!filters.source || item.marketplace === filters.source) &&
        (!filters.availability || item.availability === filters.availability) &&
        (!filters.freshness ||
          (filters.freshness === 'recent' ? fresh : !fresh)) &&
        (filters.minimumPrice === null ||
          item.price_cents >= filters.minimumPrice) &&
        (filters.maximumPrice === null ||
          item.price_cents <= filters.maximumPrice)
      )
    })
    .sort((a, b) => {
      if (filters.sort === 'profit') {
        const net = (item: typeof a) => {
          const assessment = assessments?.get(`${item.marketplace}:${item.id}`)
          return assessment?.state === 'positive' ||
            assessment?.state === 'nonpositive'
            ? (assessment.rank?.net_profit_cents ?? -Infinity)
            : -Infinity
        }
        return (
          net(b) - net(a) ||
          a.marketplace.localeCompare(b.marketplace) ||
          a.id.localeCompare(b.id)
        )
      }
      if (filters.sort === 'price-asc')
        return a.price_cents - b.price_cents || a.title.localeCompare(b.title)
      if (filters.sort === 'price-desc')
        return b.price_cents - a.price_cents || a.title.localeCompare(b.title)
      if (filters.sort === 'title') return a.title.localeCompare(b.title)
      return (
        (b.observed_on ?? '').localeCompare(a.observed_on ?? '') ||
        a.title.localeCompare(b.title)
      )
    })
}
