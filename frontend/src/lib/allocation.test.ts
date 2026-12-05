import { describe, it, expect } from 'vitest'
import {
  allocation,
  allocationPolicy,
  allocationScore,
  defaultPreferences,
} from './allocation'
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
      availability: 'active',
      observed_on: new Date().toISOString().slice(0, 10),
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
      evidence_as_of: new Date().toISOString().slice(0, 10),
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
  it('rejects unavailable, unknown, stale and future evidence and suppresses cross-post aliases privately', () => {
    for (const change of [
      { availability: 'unavailable' },
      { availability: 'unknown' },
      { observed_on: '2000-01-01' },
      { observed_on: '2999-01-01' },
    ]) {
      const changed = datasetSchema.parse({
        ...dataset,
        listings: [{ ...dataset.listings[0], ...change }],
      })
      expect(
        allocation(changed, ledger, defaultPreferences).candidates,
      ).toHaveLength(0)
    }
    const changed = structuredClone(dataset)
    changed.listings[0].aliases = [
      'https://www.facebook.com/marketplace/item/shared',
    ]
    const personal = parseLedger({
      ...ledger,
      dismissed: [
        {
          url: 'https://facebook.com/marketplace/item/shared/?tracking=1',
          title: 'Private dismissal',
        },
      ],
    })
    expect(
      allocation(changed, personal, defaultPreferences).candidates,
    ).toHaveLength(0)
    expect(
      allocation(changed, ledger, defaultPreferences).candidates,
    ).toHaveLength(1)
    changed.valuations[0].evidence_as_of = '2000-01-01'
    expect(
      allocation(changed, ledger, defaultPreferences).candidates,
    ).toHaveLength(0)
  })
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
  it('scales exposure with support, time, net/daily return and hard-ceiling cent rounding', () => {
    const valuation = dataset.valuations[0]
    const policy = (change = {}, profit = 10000, cost = 6000) =>
      allocationPolicy({ ...valuation, ...change }, profit, cost, 100000, 20)
    const ordinary = policy()
    expect(ordinary.exposurePercent).toBe(7)
    expect(policy({ verified_sale_count: 10 }).exposurePercent).toBe(20)
    expect(
      policy({ confidence: 'low', asking_count: 10 }).exposurePercent,
    ).toBeLessThan(ordinary.exposurePercent)
    expect(policy({ selling_days: 30 }).exposurePercent).toBeLessThan(
      ordinary.exposurePercent,
    )
    expect(policy({}, 1000, 10000).exposurePercent).toBeLessThan(
      ordinary.exposurePercent,
    )
    expect(policy({ selling_days: null }).exposurePercent).toBe(0)
    expect(policy({ category_qualified: false }).exposurePercent).toBe(0)
    expect(policy({}, -1).exposurePercent).toBe(0)
    expect(
      allocationPolicy(
        { ...valuation, verified_sale_count: 10 },
        10000,
        6000,
        10001,
        3,
      ),
    ).toMatchObject({ exposurePercent: 3, allocationCents: 300 })
    expect(allocationScore(500, 7, 20)).toBeLessThan(allocationScore(500, 7, 5))
  })
  it('explains cash/inventory exclusions and keeps aggregate basket spending within cash', () => {
    const cashLedger = parseLedger({
      version: 4,
      transactions: [ledger.transactions[0]],
    })
    const many = datasetSchema.parse({
      ...dataset,
      listings: Array.from({ length: 20 }, (_, i) => ({
        ...dataset.listings[0],
        id: String(i),
        url: `https://www.trademe.co.nz/a/listing/${i}`,
      })),
      valuations: Array.from({ length: 20 }, (_, i) => ({
        ...dataset.valuations[0],
        listing_id: String(i),
      })),
      rankings: Array.from({ length: 20 }, (_, i) => ({
        ...dataset.rankings[0],
        listing_id: String(i),
      })),
    })
    const result = allocation(many, cashLedger, defaultPreferences)
    expect(result.candidates).toHaveLength(20)
    expect(result.suggested).toHaveLength(16)
    expect(result.remaining).toBe(4000)
    expect(
      result.suggested.reduce((sum, item) => sum + item.upfrontCents, 0),
    ).toBeLessThanOrEqual(result.totals.cash)
    const tied = parseLedger({
      ...ledger,
      transactions: [
        ledger.transactions[0],
        { ...ledger.transactions[1], price: 100000 },
      ],
    })
    const none = allocation(dataset, tied, defaultPreferences)
    expect(none.candidates).toHaveLength(0)
    expect(none.excluded[0].reason).toContain('available cash')
    expect(none.totals).toMatchObject({
      cash: 0,
      inventoryCapital: 100000,
      bankroll: 100000,
    })
    expect(result.candidates[0].allocationReason).toContain(
      'not a measured sale probability',
    )
    expect(result.candidates[0].allocationCents).toBe(7000)
  })
  it('uses the published fresh shortlist rather than promoting retained history', () => {
    const current = datasetSchema.parse({
      ...dataset,
      discovery_summary: {
        mode: 'live_attempt',
        as_of: new Date().toISOString().slice(0, 10),
        discovered_links: 100,
        verified_observations: 1,
        distinct_candidates: 1,
        duplicates_removed: 0,
        fresh_candidates: 1,
        valued: 1,
        qualified: 1,
        rankable: 1,
        shortlist: [],
        categories: { cameras: 1 },
        exclusions: {},
      },
    })
    const result = allocation(current, ledger, defaultPreferences)
    expect(result.candidates).toHaveLength(0)
    expect(result.excluded[0].reason).toContain('best 100')
    const included = datasetSchema.parse({
      ...current,
      discovery_summary: {
        ...current.discovery_summary,
        shortlist: [{ marketplace: 'trademe', listing_id: 'a' }],
      },
    })
    expect(
      allocation(included, ledger, defaultPreferences).candidates,
    ).toHaveLength(1)
  })
})
