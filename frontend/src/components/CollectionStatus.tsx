import type { Dataset } from '@/lib/dataset'
import { money } from '@/lib/ledger'
import { isFreshEvidence } from '@/lib/evidence'
import { Button } from '@/components/ui/button'

const sourceName = {
  facebook: 'Facebook Marketplace',
  trademe: 'Trade Me',
} as const

export function CollectionStatus({ dataset }: { dataset: Dataset }) {
  return (
    <section
      className="opportunities ledger-section collection-status"
      aria-labelledby="fetch-title"
    >
      <h2 id="fetch-title">Marketplace fetching</h2>
      <p>
        Daily GitHub Actions fetch at 17:17 UTC across electronics, computers,
        gaming, clothing, toys, books and furniture. Each category checks its
        first public results page, up to 40 fixed-price listings. Coverage and
        access outcomes are shown below; these are source observations, not
        guaranteed profits.
      </p>
      <div className="form-actions">
        <a
          href="https://github.com/GoogleBudFunTime/FlipFinder/actions/workflows/fetch.yml"
          target="_blank"
          rel="noopener noreferrer"
        >
          View fetch runs ↗
        </a>
        <a
          href="https://github.com/GoogleBudFunTime/FlipFinder/actions/workflows/pages.yml"
          target="_blank"
          rel="noopener noreferrer"
        >
          View site publish runs ↗
        </a>
        <Button onClick={() => window.location.reload()}>
          Reload published data
        </Button>
      </div>
      <p>
        Dataset published:{' '}
        <time dateTime={dataset.generated_at}>
          {new Date(dataset.generated_at).toLocaleString('en-NZ')}
        </time>
      </p>
      <ul className="record-list">
        {dataset.history_summary && (
          <li>
            <p>
              Public history: {dataset.history_summary.total_observations}{' '}
              observations retained;{' '}
              {dataset.history_summary.previous_observations} existed before
              this publication. SQLite stays in workflow artifacts.
            </p>
          </li>
        )}
        {(['trademe', 'facebook'] as const).map((market) => {
          const report = dataset.source_reports.find(
            (x) => x.marketplace === market,
          )
          return (
            <li key={market}>
              <div>
                <strong>
                  {sourceName[market]} · {report?.status ?? 'Not yet fetched'}
                </strong>
                <p>
                  {report?.message ??
                    'No live fetch outcome has been published. Authorised imports remain available.'}
                </p>
                {report && (
                  <>
                    <p>
                      Last attempt:{' '}
                      <time dateTime={report.attempted_at}>
                        {new Date(report.attempted_at).toLocaleString('en-NZ')}
                      </time>{' '}
                      · {report.count} verified in this attempt
                    </p>
                    <p>
                      Last successful source fetch:{' '}
                      {report.last_success_at
                        ? new Date(report.last_success_at).toLocaleString(
                            'en-NZ',
                          )
                        : 'not yet available'}
                    </p>
                    {report.coverage.length > 0 && (
                      <details>
                        <summary>
                          Category coverage · {report.coverage.length} attempted
                        </summary>
                        <ul className="record-list">
                          {report.coverage.map((coverage) => (
                            <li key={coverage.category}>
                              <div>
                                <strong>
                                  {coverage.category} · {coverage.status}
                                </strong>
                                <p>
                                  {coverage.discovered} fixed-price links
                                  discovered · {coverage.visited} detail pages
                                  visited · {coverage.count} verified listings
                                </p>
                                <p>{coverage.message}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <h3>Fetched listings · {dataset.listings.length}</h3>
      <p>
        Source observations remain visible while full-cost, sale-time or
        condition evidence is missing. Only eligible items appear in the
        cash-safe recommendations below.
      </p>
      {!dataset.listings.length ? (
        <p>
          No verified listings are available. Check the source outcomes above.
        </p>
      ) : (
        <ul className="record-list">
          {dataset.listings.map((item) => (
            <li key={`${item.marketplace}:${item.id}`}>
              <div>
                <h4>{item.title}</h4>
                <p>
                  {sourceName[item.marketplace]} ·{' '}
                  {item.category ?? 'Uncategorised'} ·{' '}
                  {item.location ?? 'Location unknown'} ·{' '}
                  {money(item.price_cents)}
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
                <details>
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
                <a href={item.url} target="_blank" rel="noopener noreferrer">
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
