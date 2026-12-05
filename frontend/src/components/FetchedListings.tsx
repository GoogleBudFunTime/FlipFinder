import { useState } from 'react'
import type { Dataset } from '@/lib/dataset'
import { money, parseMoney } from '@/lib/ledger'
import { isFreshEvidence } from '@/lib/evidence'
import { filterListings } from '@/lib/listing-filters'
import { listingAssessments } from '@/lib/listing-assessment'
import { Button } from '@/components/ui/button'
import { ListingEconomics } from './ListingEconomics'

const defaults = {
  query: '',
  category: '',
  source: '',
  availability: '',
  freshness: '',
  minimumPrice: '',
  maximumPrice: '',
  assessment: '',
  minimumProfit: '',
  minimumReturn: '',
  sort: 'recent',
}
const sourceName = {
  facebook: 'Facebook Marketplace',
  trademe: 'Trade Me',
} as const

export function FetchedListings({ dataset }: { dataset: Dataset }) {
  const [filters, setFilters] = useState(defaults)
  const [page, setPage] = useState(0)
  const assessments = listingAssessments(dataset)
  let error = ''
  let minimumPrice: number | null = null
  let maximumPrice: number | null = null
  let minimumProfit: number | null = null
  let minimumReturn: number | null = null
  try {
    minimumProfit = filters.minimumProfit
      ? parseMoney(filters.minimumProfit)
      : null
    minimumReturn = filters.minimumReturn ? Number(filters.minimumReturn) : null
    if (
      minimumReturn !== null &&
      (!Number.isSafeInteger(minimumReturn) || minimumReturn < 0)
    )
      error = 'Minimum return must be a non-negative whole percentage.'
    minimumPrice = filters.minimumPrice
      ? parseMoney(filters.minimumPrice)
      : null
    maximumPrice = filters.maximumPrice
      ? parseMoney(filters.maximumPrice)
      : null
    if (
      minimumPrice !== null &&
      maximumPrice !== null &&
      minimumPrice > maximumPrice
    )
      error = 'Minimum price cannot exceed maximum price.'
  } catch {
    error = 'Enter prices and profit in $NZ with up to two decimal places.'
  }
  const listings = error
    ? []
    : filterListings(
        dataset.listings,
        {
          ...filters,
          minimumPrice,
          maximumPrice,
          minimumProfit,
          minimumReturn,
        },
        new Date(),
        assessments,
      )
  const categories = [
    ...new Set(
      dataset.listings.map((item) => item.category ?? 'uncategorised'),
    ),
  ].sort()
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(listings.length / 50) - 1),
  )
  function update(key: keyof typeof defaults, value: string) {
    setFilters({ ...filters, [key]: value })
    setPage(0)
  }
  return (
    <section
      className="ledger fetched-listings"
      aria-labelledby="fetched-listings-title"
    >
      <h3 id="fetched-listings-title">
        Fetched listings · {dataset.listings.length}
      </h3>
      <p>
        Search all fetched observations, including items that still lack enough
        cost or sale evidence for a recommendation. Filters change this view
        only.
      </p>
      <p>
        {[
          ['positive', 'positive net estimates'],
          ['nonpositive', 'break-even/loss estimates'],
          ['needs-checks', 'awaiting checks'],
          ['unassessed', 'without supported resale'],
        ]
          .map(
            ([state, label]) =>
              `${[...assessments.values()].filter((value) => value.state === state).length} ${label}`,
          )
          .join(' · ')}
        . Net estimates can be assessed while selling time is unknown. They are
        not cash-eligible purchase recommendations.
      </p>
      <div
        className="ledger-form"
        role="search"
        aria-label="Search and filter fetched listings"
      >
        <label>
          Search fetched listings
          <input
            type="search"
            value={filters.query}
            placeholder="Title, model, description or location"
            onChange={(event) => update('query', event.target.value)}
          />
        </label>
        <label>
          Fetched category
          <select
            value={filters.category}
            onChange={(event) => update('category', event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fetched source
          <select
            value={filters.source}
            onChange={(event) => update('source', event.target.value)}
          >
            <option value="">Both marketplaces</option>
            <option value="trademe">Trade Me</option>
            <option value="facebook">Facebook Marketplace</option>
          </select>
        </label>
        <label>
          Availability
          <select
            value={filters.availability}
            onChange={(event) => update('availability', event.target.value)}
          >
            <option value="">Any availability</option>
            <option value="active">Active</option>
            <option value="unavailable">Unavailable</option>
            <option value="unknown">Unverified</option>
          </select>
        </label>
        <label>
          Evidence freshness
          <select
            value={filters.freshness}
            onChange={(event) => update('freshness', event.target.value)}
          >
            <option value="">All observation dates</option>
            <option value="recent">Recent — last 7 days</option>
            <option value="stale">Stale, future or undated</option>
          </select>
        </label>
        <label>
          Minimum price ($NZ)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={filters.minimumPrice}
            onChange={(event) => update('minimumPrice', event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'listing-filter-error' : undefined}
          />
        </label>
        <label>
          Maximum price ($NZ)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={filters.maximumPrice}
            onChange={(event) => update('maximumPrice', event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'listing-filter-error' : undefined}
          />
        </label>
        <label>
          Sort fetched listings
          <select
            value={filters.sort}
            onChange={(event) => update('sort', event.target.value)}
          >
            <option value="recent">Most recently observed</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="title">Title: A–Z</option>
            <option value="profit">
              Expected full-cost net profit: high to low
            </option>
          </select>
        </label>
        <label>
          Profit assessment
          <select
            value={filters.assessment}
            onChange={(event) => update('assessment', event.target.value)}
          >
            <option value="">All assessments</option>
            <option value="positive">Positive expected net profit</option>
            <option value="nonpositive">Break-even or loss</option>
            <option value="needs-checks">
              Needs costs, freshness or availability checks
            </option>
            <option value="unassessed">No supported resale estimate</option>
          </select>
        </label>
        <label>
          Minimum expected net profit ($NZ)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={filters.minimumProfit}
            onChange={(event) => update('minimumProfit', event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'listing-filter-error' : undefined}
          />
        </label>
        <label>
          Minimum net return on acquisition (%)
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={filters.minimumReturn}
            onChange={(event) => update('minimumReturn', event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'listing-filter-error' : undefined}
          />
        </label>
        <div className="form-actions">
          <Button
            onClick={() => {
              setFilters(defaults)
              setPage(0)
            }}
          >
            Clear listing filters
          </Button>
        </div>
      </div>
      {error && (
        <p id="listing-filter-error" role="alert">
          {error}
        </p>
      )}
      <p role="status" aria-live="polite">
        Showing {listings.length} of {dataset.listings.length} fetched listings
        {listings.length > 50 &&
          ` · page ${currentPage + 1} of ${Math.ceil(listings.length / 50)} (50 per page)`}
      </p>
      {listings.length > 50 && (
        <nav className="form-actions" aria-label="Fetched listing pages">
          <Button
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous listing page
          </Button>
          <Button
            disabled={(currentPage + 1) * 50 >= listings.length}
            onClick={() => setPage(currentPage + 1)}
          >
            Next listing page
          </Button>
        </nav>
      )}
      {!listings.length ? (
        <p>
          {dataset.listings.length
            ? 'No listings match these filters. Change the search or clear listing filters.'
            : 'No verified listings are available. Check the source outcomes above.'}
        </p>
      ) : (
        <ul className="record-list" aria-label="Filtered fetched listings">
          {listings
            .slice(currentPage * 50, (currentPage + 1) * 50)
            .map((item) => (
              <li key={`${item.marketplace}:${item.id}`}>
                <div className="listing-overview">
                  <div>
                    <h4>{item.title}</h4>
                    <p>
                      {sourceName[item.marketplace]} ·{' '}
                      {item.category ?? 'Uncategorised'} ·{' '}
                      {item.location ?? 'Location unknown'}
                    </p>
                    <p>
                      Fetched observation — not a personalised recommendation.
                    </p>
                    <p>
                      Assessment:{' '}
                      {assessments.get(`${item.marketplace}:${item.id}`)?.state}
                      .{' '}
                      {
                        assessments.get(`${item.marketplace}:${item.id}`)
                          ?.reason
                      }
                    </p>
                    <p>
                      {item.availability} ·{' '}
                      {isFreshEvidence(item.observed_on, 7)
                        ? 'Recent observation'
                        : 'Stale or undated evidence'}{' '}
                      · observed {item.observed_on ?? 'unknown'}
                    </p>
                    <p>
                      Inbound delivery:{' '}
                      {item.delivery_cents === null
                        ? 'Unknown'
                        : money(item.delivery_cents)}
                      {item.delivery_note ? ` · ${item.delivery_note}` : ''}
                    </p>
                  </div>
                  <ListingEconomics
                    item={item}
                    valuation={
                      assessments.get(`${item.marketplace}:${item.id}`)
                        ?.valuation
                    }
                    rank={
                      assessments.get(`${item.marketplace}:${item.id}`)?.rank
                    }
                    sourceHealth={dataset.source_health?.[item.marketplace]}
                  />
                  <details className="listing-details">
                    <summary>Evidence and listing details</summary>
                    <p>
                      Model: {item.model ?? 'Unknown'} · condition:{' '}
                      {item.source_condition ?? item.condition ?? 'Unknown'} ·
                      listed: {item.listed_on ?? 'Unknown'}
                    </p>
                    <p>
                      {Object.entries(item.specifications ?? {})
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(' · ') || 'Exact specifications are unverified.'}
                    </p>
                    <p>
                      {item.description ??
                        'No verified product description available.'}
                    </p>
                    <p>
                      {dataset.rankings.find(
                        (x) =>
                          x.listing_id === item.id &&
                          x.marketplace === item.marketplace,
                      )?.reason ?? 'Insufficient evidence for ranking.'}
                    </p>
                    <p>
                      {item.images.length} public image reference
                      {item.images.length === 1 ? '' : 's'} captured. Photos are
                      available on the original listing.
                    </p>
                  </details>
                  <a
                    className="listing-link"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open original listing ↗
                  </a>
                </div>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}
