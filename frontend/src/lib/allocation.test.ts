import { describe, it, expect } from 'vitest'
import { allocation, defaultPreferences } from './allocation'
import { datasetSchema } from './dataset'
import { parseLedger } from './ledger'

const ledger = parseLedger({
  version: 4,
  transactions: [
    { id: 'd', kind: 'deposit', date: '2026-12-01', amount: 100000 },
    {
      id: 'p',
      kind: 'purchase',
      date: '2026-12-01',
      name: 'Held inventory',
      price: 90000,
      delivery: 0,
      repairs: 0,
      other: 0,
    },
  ],
})
const dataset = datasetSchema.parse({
  schema_version: 2,
  currency: 'NZD',
  generated_at: '2026-12-04T00:00:00Z',
  last_scan_completed_at: null,
  source_status: 'imported',
  listings: [
    {
      id: 'a',
      marketplace: 'trademe',
      title: 'Camera',
      url: 'https://www.trademe.co.nz/a/listing/1',
      price_cents: 5000,
      delivery_cents: 1000,
      location: null,
    },
  ],
  valuations: [
    {
      listing_id: 'a',
      marketplace: 'trademe',
      resale_cents: 20000,
      verified_sale_count: 3,
      asking_count: 1,
      outliers_removed: 0,
      confidence: 'medium',
      reason: 'Fixture',
      evidence_as_of: '2026-12-04',
      selling_days: 5,
    },
  ],
  rankings: [
    {
      listing_id: 'a',
      marketplace: 'trademe',
      score_cents: 500,
      net_profit_cents: 10000,
      profit_per_day_cents: 2000,
      upfront_cents: 6000,
      incremental_profit_cents: 0,
      reason: 'Fixture',
    },
  ],
})
describe('cash-safe allocation', () => {
  it('uses full upfront cash independently of inventory and bankroll', () => {
    expect(
      allocation(dataset, ledger, defaultPreferences).candidates,
    ).toHaveLength(1)
    const expensive = structuredClone(dataset)
    expensive.rankings[0].upfront_cents = 11000
    expect(
      allocation(expensive, ledger, defaultPreferences).candidates,
    ).toHaveLength(0)
  })
  it('recomputes every personal limit and distinguishes exceptional exposure', () => {
    for (const change of [
      { minimumProfit: 10001 },
      { minimumProfitPerDay: 2001 },
      { maximumPrice: 4999 },
      { maximumExposurePercent: 5 },
    ])
      expect(
        allocation(dataset, ledger, { ...defaultPreferences, ...change })
          .candidates,
      ).toHaveLength(0)
    const bigger = structuredClone(dataset)
    bigger.rankings[0].upfront_cents = 15000
    const cashLedger = parseLedger({
      version: 4,
      transactions: [ledger.transactions[0]],
    })
    expect(
      allocation(bigger, cashLedger, defaultPreferences).candidates,
    ).toHaveLength(0)
    bigger.valuations[0].verified_sale_count = 10
    expect(
      allocation(bigger, cashLedger, defaultPreferences).candidates,
    ).toHaveLength(1)
    expect(
      allocation(bigger, cashLedger, {
        ...defaultPreferences,
        maximumExposurePercent: 10,
      }).candidates,
    ).toHaveLength(0)
  })
})
