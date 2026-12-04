import { describe, it, expect } from 'vitest'
import { datasetSchema } from './dataset'
import { parseLedger, ledgerTotals } from './ledger'
import { inventoryAgeing } from './inventory'

const today = new Date('2026-12-04T12:00:00Z')
const url = 'https://www.trademe.co.nz/a/marketplace/listing/123'
const ledger = parseLedger({
  version: 4,
  transactions: [
    { id: 'd', kind: 'deposit', date: '2026-10-01', amount: 100000 },
    {
      id: 'p',
      kind: 'purchase',
      date: '2026-11-24',
      name: 'Camera',
      url,
      price: 20000,
      delivery: 1000,
      repairs: 0,
      other: 0,
      estimate: {
        recordedAt: '2026-11-24T00:00:00Z',
        resale: 30000,
        sellingCosts: 1000,
        acquisitionCost: 21000,
        repairCost: 0,
        days: 10,
        workMinutes: 0,
      },
    },
  ],
})
const dataset = datasetSchema.parse({
  schema_version: 2,
  currency: 'NZD',
  generated_at: today.toISOString(),
  last_scan_completed_at: null,
  source_status: 'imported',
  listings: [
    {
      id: '123',
      marketplace: 'trademe',
      title: 'Camera',
      url,
      price_cents: 25000,
      delivery_cents: null,
      location: 'Wellington',
      availability: 'active',
      observed_on: '2026-12-04',
    },
  ],
  valuations: [
    {
      listing_id: '123',
      marketplace: 'trademe',
      resale_cents: 28000,
      verified_sale_count: 3,
      asking_count: 0,
      outliers_removed: 0,
      confidence: 'medium',
      reason: 'Matched dated sales',
      evidence_as_of: '2026-12-04',
      selling_days: 10,
    },
  ],
})

describe('inventory ageing', () => {
  it('classifies all age boundaries against the original estimate', () => {
    for (const [day, stage] of [
      ['2026-11-25', 'Recent'],
      ['2026-12-02', 'Approaching'],
      ['2026-12-04', 'Overdue'],
      ['2026-12-15', 'Long-held'],
    ])
      expect(
        inventoryAgeing(ledger, null, new Date(`${day}T12:00:00Z`))[0].stage,
      ).toBe(stage)
    const unknown = structuredClone(ledger)
    if (unknown.transactions[1].kind === 'purchase')
      delete unknown.transactions[1].estimate
    expect(inventoryAgeing(unknown, dataset, today)[0]).toMatchObject({
      stage: 'No original time estimate',
      profit: null,
    })
  })
  it('uses only fresh matched evidence and includes all actual acquisition costs', () => {
    expect(inventoryAgeing(ledger, dataset, today)[0]).toMatchObject({
      fresh: true,
      suggested: 25200,
      profit: 3200,
    })
    const loss = structuredClone(dataset)
    loss.valuations[0].resale_cents = 20000
    expect(inventoryAgeing(ledger, loss, today)[0].profit).toBe(-4000)
    for (const change of ['stale', 'future', 'unmatched', 'blocked']) {
      const changed = structuredClone(dataset)
      if (change === 'stale')
        changed.valuations[0].evidence_as_of = '2026-01-01'
      if (change === 'future') changed.listings[0].observed_on = '2026-12-05'
      if (change === 'unmatched')
        changed.listings[0].url =
          'https://www.trademe.co.nz/a/marketplace/listing/999'
      if (change === 'blocked')
        changed.source_health = { trademe: 'blocked', facebook: 'not_imported' }
      expect(inventoryAgeing(ledger, changed, today)[0].suggested).toBeNull()
    }
  })
  it('never changes records or external prices, caps uplift and excludes sold items', () => {
    const before = JSON.stringify({ ledger, dataset })
    const higher = structuredClone(dataset)
    higher.valuations[0].resale_cents = 100000
    expect(inventoryAgeing(ledger, higher, today)[0].suggested).toBe(27000)
    inventoryAgeing(ledger, dataset, today)
    expect(JSON.stringify({ ledger, dataset })).toBe(before)
    expect(ledgerTotals(ledger).inventoryCapital).toBe(21000)
    const sold = parseLedger({
      ...ledger,
      transactions: [
        ...ledger.transactions,
        {
          id: 's',
          kind: 'sale',
          date: '2026-12-04',
          purchaseId: 'p',
          price: 26000,
          fees: 1000,
          delivery: 0,
          other: 0,
        },
      ],
    })
    expect(inventoryAgeing(sold, dataset, today)).toEqual([])
  })
  it('uses total projected days, frozen baselines and corrected actual costs', () => {
    expect(inventoryAgeing(ledger, dataset, today)[0]).toMatchObject({
      heldDays: 10,
      remainingDays: 10,
      totalDays: 20,
      originalProfit: 8000,
      originalProfitPerDay: 800,
      profitPerDay: 160,
    })
    const changed = structuredClone(ledger)
    const purchase = changed.transactions[1]
    if (purchase.kind !== 'purchase') throw Error('Fixture purchase missing')
    purchase.other = 4000
    expect(inventoryAgeing(changed, dataset, today)[0]).toMatchObject({
      profit: -800,
      profitPerDay: -40,
      originalProfit: 8000,
    })
    purchase.date = '2026-12-04'
    expect(inventoryAgeing(changed, dataset, today)[0]).toMatchObject({
      heldDays: 0,
      totalDays: 10,
      profit: 2000,
      profitPerDay: 200,
    })
    const noTime = structuredClone(dataset)
    noTime.valuations[0].selling_days = null
    expect(inventoryAgeing(ledger, noTime, today)[0]).toMatchObject({
      remainingDays: null,
      totalDays: null,
      profitPerDay: null,
    })
  })
  it('matches durable exact identity after the original listing disappears and round trips privately', () => {
    const changed = structuredClone(ledger)
    const purchase = changed.transactions[1]
    if (purchase.kind !== 'purchase') throw Error('Fixture purchase missing')
    purchase.evidenceIdentity = {
      model: 'Model 123',
      category: 'cameras',
      condition: 'good',
      specifications: { lens: 'kit' },
    }
    const publicData = structuredClone(dataset)
    Object.assign(publicData.listings[0], {
      url: 'https://www.trademe.co.nz/a/listing/999',
      model: 'model 123',
      category: 'cameras',
      condition: 'good',
      specifications: { lens: 'kit' },
      availability: 'unavailable',
    })
    const before = JSON.stringify(changed)
    expect(inventoryAgeing(changed, publicData, today)[0].profitPerDay).toBe(
      160,
    )
    expect(JSON.stringify(changed)).toBe(before)
    expect(parseLedger(JSON.parse(before))).toEqual(changed)
    publicData.listings[0].specifications = { lens: 'different' }
    expect(inventoryAgeing(changed, publicData, today)[0].fresh).toBe(false)
    const legacy = { ...ledger, version: 5 }
    expect(parseLedger(legacy).transactions).toEqual(ledger.transactions)
  })
})
