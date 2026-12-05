import { describe, it, expect } from 'vitest'
import { allocation, defaultPreferences } from './allocation'
import { datasetSchema } from './dataset'
import { parseLedger, ledgerTotals } from './ledger'
import {
  confirmPurchase,
  dismiss,
  filterOpportunities,
  type Sort,
} from './discovery'
const ledger = parseLedger({
  version: 4,
  transactions: [
    { id: 'd', kind: 'deposit', amount: 100000, date: '2026-12-01' },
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
      title: 'Camera fixture',
      availability: 'active',
      observed_on: new Date().toISOString().slice(0, 10),
      category: 'cameras',
      url: 'https://www.trademe.co.nz/a/listing/1',
      price_cents: 5000,
      delivery_cents: 1000,
      repair_cents: 0,
      other_cents: 0,
      fees_cents: 1000,
      selling_delivery_cents: 0,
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
      net_profit_cents: 13000,
      profit_per_day_cents: 2600,
      upfront_cents: 6000,
      incremental_profit_cents: 0,
      reason: 'Fixture',
    },
  ],
})
const candidate = allocation(dataset, ledger, defaultPreferences).candidates[0]
const filters = {
  query: '',
  category: '',
  source: '',
  confidence: '',
  maximumDays: 3650,
  maximumExposure: 100,
  sort: 'score' as Sort,
}
describe('discovery actions', () => {
  it('requires actual full-cost cash/exposure confirmation and never double debits', () => {
    const actual = {
      date: '2026-12-04',
      price: 5000,
      delivery: 1100,
      repairs: 100,
      other: 100,
    }
    const bought = confirmPurchase(
      ledger,
      candidate,
      actual,
      defaultPreferences,
    )
    expect(ledgerTotals(bought)).toMatchObject({
      cash: 93700,
      inventoryCapital: 6300,
      bankroll: 100000,
    })
    expect(
      allocation(dataset, bought, defaultPreferences).candidates,
    ).toHaveLength(0)
    expect(() =>
      confirmPurchase(bought, candidate, actual, defaultPreferences),
    ).toThrow('already')
    expect(() =>
      confirmPurchase(
        ledger,
        candidate,
        { ...actual, price: 10000 },
        defaultPreferences,
      ),
    ).toThrow('limits')
    expect(() =>
      confirmPurchase(
        ledger,
        candidate,
        { ...actual, price: 100000 },
        defaultPreferences,
      ),
    ).toThrow()
  })
  it('dismisses idempotently, round trips privately and restores without financial changes', () => {
    const hidden = dismiss(dismiss(ledger, candidate.item), candidate.item)
    expect(hidden.dismissed).toHaveLength(1)
    expect(ledgerTotals(hidden)).toEqual(ledgerTotals(ledger))
    expect(
      allocation(dataset, hidden, defaultPreferences).candidates,
    ).toHaveLength(0)
    const restored = parseLedger({
      ...JSON.parse(JSON.stringify(hidden)),
      dismissed: [],
    })
    expect(
      allocation(dataset, restored, defaultPreferences).candidates,
    ).toHaveLength(1)
  })
  it('filters all required evidence and exposure dimensions and sorts deterministically', () => {
    for (const change of [
      { query: 'no match' },
      { category: 'tools' },
      { source: 'facebook' },
      { confidence: 'low' },
      { maximumDays: 4 },
      { maximumExposure: 5 },
    ])
      expect(
        filterOpportunities([candidate], { ...filters, ...change }),
      ).toHaveLength(0)
    const second = structuredClone(candidate)
    second.item.id = 'b'
    second.item.title = 'Drill'
    second.item.category = 'tools'
    second.item.price_cents = 4000
    second.rank.net_profit_cents = 20000
    second.rank.score_cents = 600
    second.valuation.selling_days = 2
    second.upfrontCents = 5000
    for (const sort of [
      'score',
      'profit',
      'price',
      'time',
      'exposure',
    ] as const)
      expect(
        filterOpportunities([candidate, second], { ...filters, sort })[0].item
          .id,
      ).toBe('b')
    for (const sort of ['category', 'source', 'confidence'] as const)
      expect(
        filterOpportunities([candidate, second], { ...filters, sort }),
      ).toHaveLength(2)
  })
  it('revalidates dynamic allocation after cash, actual costs, evidence or personal limits change', () => {
    const actual = {
      date: '2026-12-04',
      price: 5000,
      delivery: 1000,
      repairs: 0,
      other: 0,
    }
    expect(() =>
      confirmPurchase(ledger, candidate, actual, {
        ...defaultPreferences,
        maximumExposurePercent: 5,
      }),
    ).toThrow('limits')
    expect(() =>
      confirmPurchase(
        ledger,
        candidate,
        { ...actual, other: 2000 },
        defaultPreferences,
      ),
    ).toThrow('limits')
    const stale = structuredClone(candidate)
    stale.valuation.evidence_as_of = '2000-01-01'
    expect(() =>
      confirmPurchase(ledger, stale, actual, defaultPreferences),
    ).toThrow('limits')
    const low = structuredClone(candidate)
    low.valuation.confidence = 'low'
    low.valuation.asking_count = 10
    expect(() =>
      confirmPurchase(ledger, low, { ...actual, other: 1 }, defaultPreferences),
    ).toThrow('limits')
    const cashGone = parseLedger({
      ...ledger,
      transactions: [
        ...ledger.transactions,
        { id: 'w', kind: 'withdrawal', date: actual.date, amount: 95000 },
      ],
    })
    expect(() =>
      confirmPurchase(cashGone, candidate, actual, defaultPreferences),
    ).toThrow('limits')
  })
})
