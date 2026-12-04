import type { Dataset } from '@/lib/dataset'
import { Button } from '@/components/ui/button'
import { FetchedListings } from '@/components/FetchedListings'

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
        Daily GitHub Actions fetch at 17:17 UTC across electronics, cameras,
        computers, gaming, bicycles, furniture, appliances, tools, sports,
        garden, musical equipment, clothing, toys and books. Each category
        checks its first public results page, up to 10 fixed-price listings (140
        details per source). Coverage and access outcomes are shown below; these
        are source observations, not guaranteed profits.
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
      <FetchedListings dataset={dataset} />
    </section>
  )
}
