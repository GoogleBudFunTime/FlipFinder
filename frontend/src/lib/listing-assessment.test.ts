import { describe, expect, it } from 'vitest'
import { datasetSchema } from './dataset'
import { listingAssessments } from './listing-assessment'
import { filterListings, type ListingFilters } from './listing-filters'

const today = new Date('2026-12-05T12:00:00Z')
function fixture() {
  const listings = ['1', '2', '3', '4', '5'].map((id) => ({
    id,
    marketplace: 'trademe',
    title: `Item ${id}`,
    url: `https://www.trademe.co.nz/a/marketplace/listing/${id}`,
    price_cents: 10000,
    delivery_cents: id === '3' ? null : 0,
    selling_delivery_cents: 0,
    fees_cents: 0,
    repair_cents: 0,
    other_cents: 0,
    location: 'Auckland',
    availability: 'active',
    observed_on: '2026-12-05',
  }))
  return datasetSchema.parse({
    schema_version: 2,
    currency: 'NZD',
    generated_at: today.toISOString(),
    last_scan_completed_at: null,
    source_status: 'partial',
    source_health: { trademe: 'partial', facebook: 'not_imported' },
    listings,
    valuations: listings
      .filter((x) => x.id !== '4')
      .map((x) => ({
        listing_id: x.id,
        marketplace: 'trademe',
        resale_cents: x.id === '2' ? 9000 : 15000,
        verified_sale_count: 0,
        asking_count: 5,
        outliers_removed: 0,
        confidence: 'low',
        reason: 'Conservative asking evidence',
        evidence_as_of: '2026-12-05',
        selling_days: null,
      })),
    rankings: listings.map((x) => ({
      listing_id: x.id,
      marketplace: 'trademe',
      score_cents: null,
      net_profit_cents: x.id === '2' ? -1000 : 5000,
      upfront_cents: 10000,
      profit_per_day_cents: null,
      incremental_profit_cents: null,
      reason: 'Time unknown; no purchase recommendation.',
    })),
  })
}
const defaults: ListingFilters = {
  query: '',
  category: '',
  source: '',
  availability: '',
  freshness: '',
  minimumPrice: null,
  maximumPrice: null,
  sort: 'profit',
}

describe('independent profit assessment', () => {
  it('filters known net profits without durations and keeps unknowns/losses distinct', () => {
    const data = fixture()
    const before = JSON.stringify(data)
    const assessments = listingAssessments(data, today)
    expect(assessments.get('trademe:1')?.state).toBe('positive')
    expect(assessments.get('trademe:2')?.state).toBe('nonpositive')
    expect(assessments.get('trademe:3')?.state).toBe('needs-checks')
    expect(assessments.get('trademe:4')?.state).toBe('unassessed')
    const run = (filters: Partial<ListingFilters>) =>
      filterListings(
        data.listings,
        { ...defaults, ...filters },
        today,
        assessments,
      ).map((x) => x.id)
    expect(
      run({ assessment: 'positive', minimumProfit: 5000, minimumReturn: 50 }),
    ).toEqual(['1', '5'])
    expect(run({ minimumProfit: 5001 })).toEqual([])
    expect(run({ minimumReturn: 51 })).toEqual([])
    expect(run({ assessment: 'nonpositive' })).toEqual(['2'])
    expect(run({ assessment: 'needs-checks' })).toEqual(['3'])
    expect(run({})).toEqual(['1', '5', '2', '3', '4'])
    expect(JSON.stringify(data)).toBe(before)
    data.source_health = { trademe: 'blocked', facebook: 'not_imported' }
    expect(listingAssessments(data, today).get('trademe:1')?.state).toBe(
      'needs-checks',
    )
  })
  it('rejects stale comparables and never gives unknown estimates a zero profit', () => {
    const data = fixture()
    data.valuations[0].evidence_as_of = '2000-01-01'
    expect(listingAssessments(data, today).get('trademe:1')?.state).toBe(
      'needs-checks',
    )
    expect(
      listingAssessments(data, new Date('2026-12-20')).get('trademe:5')?.state,
    ).toBe('needs-checks')
  })
})
