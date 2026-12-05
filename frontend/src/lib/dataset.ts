import { z } from 'zod'

const legacyDatasetSchema = z.object({
  schema_version: z.literal(1),
  currency: z.literal('NZD'),
  generated_at: z.iso.datetime({ offset: true }),
  last_scan_completed_at: z.iso.datetime({ offset: true }).nullable(),
  source_status: z.enum(['not_configured', 'imported']),
  listings: z.array(
    z.object({
      id: z.string().min(1),
      marketplace: z.enum(['facebook', 'trademe']),
      title: z.string().min(1),
      description: z.string().max(5000).nullable().optional(),
      source_condition: z.string().nullable().optional(),
      delivery_note: z.string().nullable().optional(),
      images: z
        .array(
          z.url().refine((value) => {
            const url = new URL(value)
            return (
              url.protocol === 'https:' &&
              !url.username &&
              !url.password &&
              (url.hostname === 'trademe.tmcdn.co.nz' ||
                url.hostname.endsWith('.fbcdn.net'))
            )
          }),
        )
        .max(12)
        .default([]),
      url: z.url().refine((value) => {
        const url = new URL(value)
        return (
          !url.username &&
          !url.password &&
          url.protocol === 'https:' &&
          ((['facebook.com', 'www.facebook.com'].includes(url.hostname) &&
            url.pathname.startsWith('/marketplace/item/')) ||
            ['trademe.co.nz', 'www.trademe.co.nz'].includes(url.hostname))
        )
      }, 'Expected an HTTPS marketplace listing URL'),
      price_cents: z.number().int().nonnegative(),
      delivery_cents: z.number().int().nonnegative().nullable(),
      location: z.string().nullable(),
      availability: z
        .enum(['active', 'unavailable', 'unknown'])
        .default('unknown'),
      aliases: z
        .array(
          z
            .string()
            .url()
            .refine((value) => {
              const url = new URL(value)
              return (
                url.protocol === 'https:' &&
                !url.username &&
                !url.password &&
                [
                  'facebook.com',
                  'www.facebook.com',
                  'trademe.co.nz',
                  'www.trademe.co.nz',
                ].includes(url.hostname)
              )
            }),
        )
        .default([]),
      model: z.string().nullable().optional(),
      specifications: z.record(z.string(), z.string()).optional(),
      condition: z.string().nullable().optional(),
      category: z.string().nullable().optional(),
      observed_on: z.iso.date().nullable().optional(),
      listed_on: z.iso.date().nullable().optional(),
      selling_delivery_cents: z
        .number()
        .int()
        .nonnegative()
        .safe()
        .nullable()
        .optional(),
      fees_cents: z.number().int().nonnegative().safe().nullable().optional(),
      repair_cents: z.number().int().nonnegative().safe().nullable().optional(),
      other_cents: z.number().int().nonnegative().safe().nullable().optional(),
      work_description: z.string().nullable().optional(),
      work_minutes: z.number().int().nonnegative().nullable().optional(),
      value_uplift_cents: z
        .number()
        .int()
        .nonnegative()
        .safe()
        .nullable()
        .optional(),
    }),
  ),
})
const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
export const valuationSchema = z.object({
  comparables: z
    .array(
      z.object({
        listing_id: z.string().min(1),
        marketplace: z.enum(['facebook', 'trademe']),
        url: legacyDatasetSchema.shape.listings.element.shape.url,
        evidence_kind: z.enum(['asking', 'verified_sale']),
        price_cents: cents,
        observed_on: z.iso.date(),
        listed_on: z.iso.date().nullable(),
        sold_on: z.iso.date().nullable(),
        retained_for_price: z.boolean(),
        supports_duration: z.boolean(),
      }),
    )
    .optional(),
  source_counts: z
    .record(
      z.enum(['facebook', 'trademe']),
      z.object({ verified_sales: cents, asking_prices: cents }),
    )
    .optional(),
  active_competitors: cents.optional(),
  dated_sale_count: cents.optional(),
  time_basis: z.enum(['unknown', 'verified_sale_durations']).optional(),
  time_reason: z.string().optional(),
  category_qualified: z.boolean().optional(),
  qualification_reason: z.string().optional(),
  listing_id: z.string().min(1),
  marketplace: z.enum(['facebook', 'trademe']),
  resale_cents: cents.nullable(),
  verified_sale_count: cents,
  asking_count: cents,
  outliers_removed: cents,
  confidence: z.enum(['insufficient', 'low', 'medium']),
  reason: z.string(),
  evidence_as_of: z.iso.date().nullable(),
  selling_days: z.number().int().positive().nullable().default(null),
})
export const rankingSchema = z.object({
  listing_id: z.string().min(1),
  marketplace: z.enum(['facebook', 'trademe']),
  score_cents: cents.nullable(),
  net_profit_cents: z.number().int().safe().nullable(),
  profit_per_day_cents: z.number().int().safe().nullable(),
  upfront_cents: cents.nullable(),
  incremental_profit_cents: z.number().int().safe().nullable(),
  reason: z.string(),
})
export const datasetSchema = z.union([
  legacyDatasetSchema.extend({
    schema_version: z.literal(2),
    source_status: z.enum([
      'not_configured',
      'imported',
      'collected',
      'partial',
    ]),
    source_reports: z
      .array(
        z.object({
          marketplace: z.enum(['facebook', 'trademe']),
          status: z.enum(['success', 'partial', 'blocked', 'error']),
          attempted_at: z.iso.datetime({ offset: true }),
          last_success_at: z.iso.datetime({ offset: true }).nullable(),
          count: z.number().int().nonnegative(),
          message: z.string(),
          catalogue: z
            .object({
              as_of: z.iso.datetime({ offset: true }),
              categories_discovered: cents,
              pages_visited: cents,
              pages_pending: cents,
              pages_failed: cents,
              details_visited: cents,
              details_pending: cents,
              details_failed: cents,
            })
            .nullable()
            .optional(),
          coverage: z
            .array(
              z.object({
                category: z.string().min(1),
                status: z.enum(['success', 'partial', 'blocked', 'error']),
                discovered: z.number().int().nonnegative(),
                visited: z.number().int().nonnegative(),
                count: z.number().int().nonnegative(),
                message: z.string(),
              }),
            )
            .default([]),
        }),
      )
      .default([]),
    history_summary: z
      .object({
        previous_observations: z.number().int().nonnegative(),
        total_observations: z.number().int().nonnegative(),
      })
      .optional(),
    discovery_summary: z
      .object({
        mode: z.enum(['live_attempt', 'import', 'rebuild']),
        as_of: z.iso.date(),
        discovered_links: cents.nullable(),
        verified_observations: cents,
        distinct_candidates: cents,
        duplicates_removed: cents,
        fresh_candidates: cents,
        valued: cents,
        qualified: cents,
        rankable: cents,
        shortlist: z
          .array(
            z.object({
              marketplace: z.enum(['facebook', 'trademe']),
              listing_id: z.string().min(1),
            }),
          )
          .max(100),
        categories: z.record(z.string(), cents),
        exclusions: z.record(z.string(), cents),
      })
      .optional(),
    valuations: z.array(valuationSchema),
    rankings: z.array(rankingSchema).default([]),
    source_health: z
      .object({
        facebook: z.enum([
          'imported',
          'not_imported',
          'success',
          'partial',
          'blocked',
          'error',
        ]),
        trademe: z.enum([
          'imported',
          'not_imported',
          'success',
          'partial',
          'blocked',
          'error',
        ]),
      })
      .optional(),
  }),
  legacyDatasetSchema.transform((value) => ({
    ...value,
    valuations: [],
    rankings: [],
    source_health: undefined,
    source_reports: [],
    history_summary: undefined,
    discovery_summary: undefined,
  })),
])

export type Dataset = z.infer<typeof datasetSchema>

export async function loadDataset(signal: AbortSignal): Promise<Dataset> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}data/opportunities.json`,
    { signal, cache: 'no-cache' },
  )
  if (!response.ok)
    throw new Error('Discovery data could not be loaded. Please try again.')
  return datasetSchema.parse(await response.json())
}
