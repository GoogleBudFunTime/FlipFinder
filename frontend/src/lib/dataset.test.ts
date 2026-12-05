import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { datasetSchema } from './dataset'

const empty = {
  schema_version: 1,
  currency: 'NZD',
  generated_at: '2026-12-04T00:00:00Z',
  last_scan_completed_at: null,
  source_status: 'not_configured',
  listings: [],
}

describe('public discovery contract', () => {
  it('validates persistent catalogue coverage without treating it as a complete scan', () => {
    const catalogue = {
      as_of: empty.generated_at,
      categories_discovered: 25,
      pages_visited: 3,
      pages_pending: 30,
      pages_failed: 1,
      details_visited: 4,
      details_pending: 40,
      details_failed: 2,
    }
    const publication = {
      ...empty,
      schema_version: 2,
      source_status: 'partial',
      valuations: [],
      source_reports: [
        {
          marketplace: 'trademe',
          status: 'partial',
          attempted_at: empty.generated_at,
          last_success_at: null,
          count: 4,
          message: 'Resumable catalogue probe',
          catalogue,
        },
      ],
    }
    expect(
      datasetSchema.parse(publication).source_reports[0].catalogue,
    ).toEqual(catalogue)
    expect(datasetSchema.parse(publication).last_scan_completed_at).toBeNull()
    publication.source_reports[0].catalogue.pages_pending = -1
    expect(datasetSchema.safeParse(publication).success).toBe(false)
  })
  it('reads the engine-generated public dataset', () => {
    const publication = JSON.parse(
      readFileSync(
        new URL('../../public/data/opportunities.json', import.meta.url),
        'utf8',
      ),
    )
    expect(datasetSchema.parse(publication).currency).toBe('NZD')
  })
  it('accepts an honest unconfigured empty dataset', () => {
    expect(datasetSchema.parse(empty).last_scan_completed_at).toBeNull()
  })
  it('reads partial fetch outcomes without inventing a full scan', () => {
    const result = datasetSchema.parse({
      ...empty,
      schema_version: 2,
      source_status: 'partial',
      valuations: [],
      source_reports: [
        {
          marketplace: 'facebook',
          status: 'blocked',
          attempted_at: empty.generated_at,
          last_success_at: null,
          count: 0,
          message: 'Login required',
        },
      ],
    })
    expect(result.source_reports[0].status).toBe('blocked')
    expect(result.last_scan_completed_at).toBeNull()
  })
  it('reads v2 evidence separately and rejects invalid estimates', () => {
    const valuation = {
      listing_id: '1',
      marketplace: 'trademe',
      resale_cents: 16000,
      verified_sale_count: 0,
      asking_count: 5,
      outliers_removed: 0,
      confidence: 'low',
      reason: 'Asking prices only',
      evidence_as_of: '2026-12-04',
    }
    expect(
      datasetSchema.parse({
        ...empty,
        schema_version: 2,
        valuations: [valuation],
      }).valuations[0].verified_sale_count,
    ).toBe(0)
    expect(
      datasetSchema.safeParse({
        ...empty,
        schema_version: 2,
        valuations: [{ ...valuation, resale_cents: -1 }],
      }).success,
    ).toBe(false)
  })
  it('rejects non-NZD datasets and unsafe listing links', () => {
    expect(datasetSchema.safeParse({ ...empty, currency: 'USD' }).success).toBe(
      false,
    )
    expect(
      datasetSchema.safeParse({
        ...empty,
        listings: [
          {
            id: '1',
            marketplace: 'trademe',
            title: 'Camera',
            url: 'javascript:alert(1)',
            price_cents: 5000,
            delivery_cents: null,
            location: null,
          },
        ],
      }).success,
    ).toBe(false)
  })
  it('validates attempt counts and a bounded source-qualified shortlist while reading older publications', () => {
    const summary = {
      mode: 'import',
      as_of: '2026-12-04',
      discovered_links: null,
      verified_observations: 110,
      distinct_candidates: 105,
      duplicates_removed: 5,
      fresh_candidates: 105,
      valued: 105,
      qualified: 105,
      rankable: 105,
      shortlist: [{ marketplace: 'trademe', listing_id: '1' }],
      categories: { tools: 105 },
      exclusions: { 'Outside best 100': 5 },
    }
    const value = {
      ...empty,
      schema_version: 2,
      valuations: [],
      discovery_summary: summary,
    }
    expect(datasetSchema.parse(value).discovery_summary?.qualified).toBe(105)
    expect(datasetSchema.parse(empty).discovery_summary).toBeUndefined()
    expect(
      datasetSchema.safeParse({
        ...value,
        discovery_summary: { ...summary, fresh_candidates: -1 },
      }).success,
    ).toBe(false)
    expect(
      datasetSchema.safeParse({
        ...value,
        discovery_summary: {
          ...summary,
          shortlist: Array(101).fill(summary.shortlist[0]),
        },
      }).success,
    ).toBe(false)
  })
})
