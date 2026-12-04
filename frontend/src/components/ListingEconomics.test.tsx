import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { datasetSchema, type Dataset } from '@/lib/dataset'
import { FetchedListings } from './FetchedListings'

const today = new Date().toISOString().slice(0, 10)
const fixture = (): Dataset =>
  datasetSchema.parse({
    schema_version: 2,
    currency: 'NZD',
    generated_at: `${today}T00:00:00Z`,
    last_scan_completed_at: null,
    source_status: 'imported',
    listings: [
      {
        id: 'same',
        marketplace: 'trademe',
        title: 'Functional camera',
        url: 'https://www.trademe.co.nz/a/listing/1',
        price_cents: 10000,
        delivery_cents: 0,
        selling_delivery_cents: 0,
        fees_cents: 0,
        repair_cents: 0,
        other_cents: 0,
        location: null,
        observed_on: today,
        availability: 'active',
      },
    ],
    valuations: [
      {
        listing_id: 'same',
        marketplace: 'trademe',
        resale_cents: 9000,
        verified_sale_count: 3,
        asking_count: 2,
        outliers_removed: 0,
        confidence: 'medium',
        evidence_as_of: today,
        selling_days: 5,
        reason: 'Matched sales, conservatively discounted.',
      },
    ],
    rankings: [
      {
        listing_id: 'same',
        marketplace: 'trademe',
        net_profit_cents: -1000,
        profit_per_day_cents: -200,
        score_cents: 0,
        upfront_cents: 10000,
        incremental_profit_cents: null,
        reason: 'Full costs included.',
      },
    ],
  })

describe('visible fetched listing economics', () => {
  it('joins by source and identity, shows losses and evidence outside disclosures without mutation', () => {
    const data = fixture()
    data.valuations = [
      { ...data.valuations[0], marketplace: 'facebook', resale_cents: 999999 },
      ...data.valuations,
    ]
    const before = JSON.stringify(data)
    const html = renderToStaticMarkup(<FetchedListings dataset={data} />)
    const summary = html.slice(
      html.indexOf('Estimated listing economics'),
      html.indexOf('<details'),
    )
    for (const text of [
      'Expected net profit / day',
      '$NZ-2.00',
      '$NZ100.00',
      '$NZ90.00',
      '$NZ-10.00',
      '5 days',
      '3 verified-sale comparables',
      '2 asking-price comparables',
      'medium confidence',
      today,
    ])
      expect(summary).toContain(text)
    expect(html).not.toContain('$NZ9,999.99')
    expect(html).toContain('not a personalised recommendation')
    expect(JSON.stringify(data)).toBe(before)
  })
  it('retains evidenced zero and explains unknown costs, missing time and missing valuations', () => {
    const data = fixture()
    data.listings[0].price_cents = 0
    data.listings[0].delivery_cents = null
    data.valuations[0].selling_days = null
    let html = renderToStaticMarkup(<FetchedListings dataset={data} />)
    expect(html).toContain('$NZ0.00')
    expect(html).toContain('Unknown costs: inbound delivery.')
    expect(html).toContain('Insufficient matched sale-duration evidence.')
    data.valuations = []
    data.rankings = []
    html = renderToStaticMarkup(<FetchedListings dataset={data} />)
    expect(html).toContain('No matched model/condition valuation published.')
    expect(html).not.toContain('$NZ90.00')
  })
  it('does not present expired, future or failed-source estimates as current economics', () => {
    for (const state of [
      'old-listing',
      'future-evidence',
      'old-evidence',
      'blocked',
      'partial',
      'error',
    ]) {
      const data = fixture()
      if (state === 'old-listing') data.listings[0].observed_on = '2000-01-01'
      else if (state === 'future-evidence')
        data.valuations[0].evidence_as_of = '2999-01-01'
      else if (state === 'old-evidence')
        data.valuations[0].evidence_as_of = '2000-01-01'
      else if (state === 'blocked' || state === 'partial' || state === 'error')
        data.source_health = { trademe: state, facebook: 'not_imported' }
      const html = renderToStaticMarkup(<FetchedListings dataset={data} />)
      expect(html).not.toContain('$NZ90.00')
      expect(html).not.toContain('$NZ-2.00')
      expect(html).toContain('Unknown')
    }
  })
})
