import { describe, expect, it } from 'vitest'
import { datasetSchema } from '@/lib/dataset'
import { filterListings, type ListingFilters } from '@/lib/listing-filters'

const filters: ListingFilters = {
  query: '',
  category: '',
  source: '',
  availability: '',
  freshness: '',
  minimumPrice: null,
  maximumPrice: null,
  sort: 'recent',
}
const today = new Date('2026-12-04T12:00:00Z')
const listings = datasetSchema.parse({
  schema_version: 2,
  currency: 'NZD',
  generated_at: today.toISOString(),
  last_scan_completed_at: null,
  source_status: 'imported',
  valuations: [],
  listings: [
    {
      id: '1',
      marketplace: 'trademe',
      title: 'Wooden table',
      description: 'Solid oak dining table',
      category: 'furniture',
      price_cents: 12000,
      delivery_cents: null,
      location: 'Wellington',
      availability: 'active',
      observed_on: '2026-12-04',
      url: 'https://www.trademe.co.nz/a/marketplace/listing/1',
    },
    {
      id: '2',
      marketplace: 'facebook',
      title: 'Children’s story book',
      category: 'books',
      price_cents: 500,
      delivery_cents: 0,
      location: 'Auckland',
      availability: 'unknown',
      observed_on: '2026-10-01',
      url: 'https://www.facebook.com/marketplace/item/2',
    },
    {
      id: '3',
      marketplace: 'trademe',
      title: 'Console',
      model: 'Game Box 2',
      specifications: { storage: '1TB' },
      category: 'gaming',
      price_cents: 20000,
      delivery_cents: null,
      location: 'Auckland',
      availability: 'active',
      observed_on: '2026-12-03',
      url: 'https://www.trademe.co.nz/a/marketplace/listing/3',
    },
  ],
}).listings

describe('fetched listing filters', () => {
  const run = (values: Partial<ListingFilters>) =>
    filterListings(listings, { ...filters, ...values }, today).map((x) => x.id)
  it('searches all terms across actual listing text, metadata and location', () => {
    expect(run({ query: ' OAK wellington ' })).toEqual(['1'])
    expect(run({ query: 'box 1TB auckland' })).toEqual(['3'])
    expect(run({ query: 'missing' })).toEqual([])
  })
  it('intersects source, category, exact price boundaries, availability and freshness', () => {
    expect(
      run({
        category: 'furniture',
        source: 'trademe',
        minimumPrice: 12000,
        maximumPrice: 12000,
        availability: 'active',
        freshness: 'recent',
      }),
    ).toEqual(['1'])
    expect(run({ source: 'facebook', freshness: 'recent' })).toEqual([])
    expect(run({ availability: 'unknown', freshness: 'stale' })).toEqual(['2'])
    expect(run({ maximumPrice: 11999 })).toEqual(['2'])
    expect(run({ category: 'books', source: 'trademe' })).toEqual([])
  })
  it('sorts copies deterministically without mutating source observations', () => {
    const original = JSON.stringify(listings)
    expect(run({ sort: 'price-asc' })).toEqual(['2', '1', '3'])
    expect(run({ sort: 'price-desc' })).toEqual(['3', '1', '2'])
    expect(run({ sort: 'title' })).toEqual(['2', '3', '1'])
    expect(run({})).toEqual(['1', '3', '2'])
    expect(JSON.stringify(listings)).toBe(original)
  })
})
