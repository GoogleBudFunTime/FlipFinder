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
        Daily GitHub Actions fetch at 17:17 UTC. Trade Me discovers Marketplace
        categories and follows public pagination using a persistent queue: up to
        12 catalogue pages and 80 product details per run. Facebook uses 14
        bounded searches with up to 10 details each. Catalogue coverage is
        incremental, not a claim that every product was checked today. Only
        supported NZD fixed-price observations can be assessed; auctions without
        a purchase price remain unsupported. Source observations are not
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
      {dataset.discovery_summary ? (
        <div>
          <h3>Daily yield · {dataset.discovery_summary.as_of}</h3>
          <p>
            Target: approximately 50–100 fresh distinct candidates, never a
            quota for recommendations.{' '}
            {dataset.discovery_summary.mode === 'live_attempt'
              ? 'This live attempt'
              : dataset.discovery_summary.mode === 'import'
                ? 'Imported observations — not a live scan'
                : 'Rebuild — no new live scan'}
            ; counts are as published, not proof of current availability.
          </p>
          <p>
            {dataset.discovery_summary.discovered_links ?? 'Unknown'} discovered
            links (may repeat) ·{' '}
            {dataset.discovery_summary.verified_observations} verified asking
            observations · {dataset.discovery_summary.distinct_candidates}{' '}
            distinct candidates · {dataset.discovery_summary.duplicates_removed}{' '}
            duplicates/cross-posts removed ·{' '}
            {dataset.discovery_summary.fresh_candidates} fresh active ·{' '}
            {dataset.discovery_summary.valued} resale-valued ·{' '}
            {dataset.discovery_summary.qualified} evidence-qualified ·{' '}
            {dataset.discovery_summary.rankable} rankable ·{' '}
            {dataset.discovery_summary.shortlist.length} shortlisted.
          </p>
          <p>
            {dataset.discovery_summary.shortlist.length < 50
              ? `Shortfall: ${50 - dataset.discovery_summary.shortlist.length} below the lower target. Access, identity, costs or market evidence may prevent qualification; weak items are never added to fill the target.`
              : 'Best qualifying candidates are capped at 100 in deterministic adjusted-score/source/identity order.'}{' '}
            Cash-eligible counts are computed privately below; retained history
            is excluded from these attempt counts.
          </p>
          <details>
            <summary>Yield distribution and exclusions</summary>
            <ul>
              {Object.entries(dataset.discovery_summary.categories).map(
                ([name, count]) => (
                  <li key={name}>
                    {name}: {count} fresh candidates
                  </li>
                ),
              )}
            </ul>
            <ul>
              {Object.entries(dataset.discovery_summary.exclusions).map(
                ([reason, count]) => (
                  <li key={reason}>
                    {count} · {reason}
                  </li>
                ),
              )}
            </ul>
          </details>
        </div>
      ) : (
        <p>
          Daily yield counts unavailable in this older publication; historical
          listing volume is not a daily discovery count.
        </p>
      )}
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
                    {report.catalogue && (
                      <div>
                        <h3>Trade Me catalogue coverage</h3>
                        <p>
                          {report.catalogue.categories_discovered} category
                          paths discovered · {report.catalogue.pages_visited}{' '}
                          pages inspected · {report.catalogue.pages_pending}{' '}
                          pages pending · {report.catalogue.pages_failed} page
                          failures.
                        </p>
                        <p>
                          {report.catalogue.details_visited} supported details
                          inspected · {report.catalogue.details_pending} details
                          pending · {report.catalogue.details_failed}{' '}
                          unsupported or failed details. These cumulative queue
                          counts are not new daily listings or verified sales.
                        </p>
                      </div>
                    )}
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
                                  {coverage.discovered} listing links discovered
                                  · {coverage.visited} detail pages visited ·{' '}
                                  {coverage.count} verified listings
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
