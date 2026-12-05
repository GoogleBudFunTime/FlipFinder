import { useState, type FormEvent } from 'react'
import { Button } from './ui/button'
import {
  allocation,
  defaultPreferences,
  preferencesKey,
  preferencesSchema,
  type Preferences,
} from '@/lib/allocation'
import {
  loadLedger,
  money,
  parseMoney,
  parseLedger,
  ledgerKey,
  type Ledger,
} from '@/lib/ledger'
import { confirmPurchase, dismiss } from '@/lib/discovery'
import { OpportunityList } from './OpportunityList'
import { CollectionStatus } from './CollectionStatus'
import type { Dataset } from '@/lib/dataset'

export function Discovery({ dataset }: { dataset: Dataset }) {
  const [ledger, setLedger] = useState(loadLedger)
  const [settings, setSettings] = useState(() => {
    try {
      const raw = localStorage.getItem(preferencesKey)
      return {
        value: raw
          ? preferencesSchema.parse(JSON.parse(raw))
          : defaultPreferences,
        error: '',
      }
    } catch {
      return {
        value: defaultPreferences,
        error:
          'Saved preferences are unreadable; they have not been overwritten.',
      }
    }
  })
  const [feedback, setFeedback] = useState('')
  const result = allocation(dataset, ledger.ledger, settings.value)
  function persist(next: Ledger) {
    if (ledger.error || settings.error)
      throw new Error('Saved data must be recovered before recording activity.')
    if (localStorage.getItem(ledgerKey) !== ledger.stored)
      throw new Error('Records changed in another tab. Reload before saving.')
    const stored = JSON.stringify(next)
    localStorage.setItem(ledgerKey, stored)
    setLedger({ ledger: next, stored, error: null })
  }
  function action(run: () => void) {
    try {
      run()
      setFeedback('Saved locally. Cash and suggestions have been recomputed.')
    } catch (cause) {
      setFeedback(
        cause instanceof Error
          ? cause.message
          : 'Could not save; existing records unchanged.',
      )
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      if (settings.error) throw new Error(settings.error)
      const value: Preferences = preferencesSchema.parse({
        version: 1,
        minimumProfit: parseMoney(String(data.get('minimumProfit'))),
        minimumProfitPerDay: parseMoney(
          String(data.get('minimumProfitPerDay')),
        ),
        maximumPrice: parseMoney(String(data.get('maximumPrice'))),
        maximumExposurePercent: Number(data.get('maximumExposurePercent')),
      })
      localStorage.setItem(preferencesKey, JSON.stringify(value))
      setSettings({ value, error: '' })
      setFeedback(
        'Preferences saved. Cash-safe suggestions recomputed locally.',
      )
    } catch (cause) {
      setFeedback(
        cause instanceof Error
          ? cause.message
          : 'Preferences could not be saved.',
      )
    }
  }
  return (
    <>
      <CollectionStatus dataset={dataset} />
      <section
        className="opportunities ledger-section ledger"
        aria-labelledby="allocation-title"
      >
        <h2 id="allocation-title">Your cash-safe limits</h2>
        <p role="status">
          Source coverage: Facebook{' '}
          {dataset.source_health?.facebook ?? 'unknown'}; Trade Me{' '}
          {dataset.source_health?.trademe ?? 'unknown'}. Unavailable,
          unknown-availability and stale listings are excluded; nothing is
          inferred from a missing source.
        </p>
        <p>
          Cash {money(result.totals.cash)} · inventory at cost{' '}
          {money(result.totals.inventoryCapital)} · bankroll{' '}
          {money(result.totals.bankroll)}. Inventory is not spendable cash.
        </p>
        <p>
          Opportunity-dependent ceilings range from 2% to 20% of bankroll.
          Strong verified evidence, quick selling and efficient daily/net
          returns support more exposure; uncertain or slow returns support less.
          Your lower personal limit always wins. Suggested baskets never exceed
          available cash; they do not reserve it.
        </p>
        {ledger.error && <p role="alert">{ledger.error}</p>}
        {settings.error && <p role="alert">{settings.error}</p>}
        <form className="ledger-form" onSubmit={save}>
          {(
            ['minimumProfit', 'minimumProfitPerDay', 'maximumPrice'] as const
          ).map((name, index) => (
            <label key={name}>
              {
                [
                  'Minimum net profit',
                  'Minimum net profit / day',
                  'Maximum purchase price',
                ][index]
              }{' '}
              ($NZ)
              <input
                name={name}
                required
                inputMode="decimal"
                pattern="[0-9]+(\.[0-9]{1,2})?"
                defaultValue={(settings.value[name] / 100).toFixed(2)}
              />
            </label>
          ))}
          <label>
            Maximum single-item bankroll exposure (%)
            <input
              name="maximumExposurePercent"
              type="number"
              min="1"
              max="100"
              step="1"
              required
              defaultValue={settings.value.maximumExposurePercent}
            />
          </label>
          <div className="form-actions">
            <Button type="submit">Save limits</Button>
          </div>
        </form>
        <p role="status">
          {result.candidates.length} cash-eligible · {result.suggested.length}{' '}
          in the cash-safe suggested basket
          {feedback && <span> · {feedback}</span>}
        </p>
        <details>
          <summary>
            Personal eligibility exclusions · {result.excluded.length}
          </summary>
          <ul className="record-list">
            {result.excluded.map((entry) => (
              <li key={`${entry.marketplace}:${entry.id}`}>
                <strong>{entry.title}</strong>
                <span>{entry.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <OpportunityList
        items={result.candidates}
        blocked={Boolean(ledger.error || settings.error)}
        onDismiss={(candidate) =>
          action(() => persist(dismiss(ledger.ledger, candidate.item)))
        }
        onBuy={(candidate, data) =>
          action(() =>
            persist(
              confirmPurchase(
                ledger.ledger,
                candidate,
                {
                  date: String(data.get('date')),
                  price: parseMoney(String(data.get('price'))),
                  delivery: parseMoney(String(data.get('delivery'))),
                  repairs: parseMoney(String(data.get('repairs'))),
                  other: parseMoney(String(data.get('other'))),
                },
                settings.value,
              ),
            ),
          )
        }
      />
      <section
        className="opportunities ledger-section"
        aria-label="Dismissed listings"
      >
        <h2>Dismissed listings</h2>
        <p>
          Private in this browser and included in ledger backups. Dismissal
          never changes money.
        </p>
        {!ledger.ledger.dismissed.length ? (
          <p>No dismissed listings.</p>
        ) : (
          <ul className="record-list">
            {ledger.ledger.dismissed.map((item) => (
              <li key={item.url}>
                <span>{item.title}</span>
                <Button
                  onClick={() =>
                    action(() =>
                      persist(
                        parseLedger({
                          ...ledger.ledger,
                          dismissed: ledger.ledger.dismissed.filter(
                            (x) => x.url !== item.url,
                          ),
                        }),
                      ),
                    )
                  }
                >
                  Restore {item.title}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
