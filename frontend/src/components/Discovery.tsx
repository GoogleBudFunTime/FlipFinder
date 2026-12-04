import { useState, type FormEvent } from 'react'
import { Button } from './ui/button'
import {
  allocation,
  defaultPreferences,
  preferencesKey,
  preferencesSchema,
  type Preferences,
} from '@/lib/allocation'
import { loadLedger, money, parseMoney } from '@/lib/ledger'
import type { Dataset } from '@/lib/dataset'

export function Discovery({ dataset }: { dataset: Dataset }) {
  const [ledger] = useState(loadLedger)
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
    <section
      className="opportunities ledger-section ledger"
      aria-labelledby="allocation-title"
    >
      <h2 id="allocation-title">Your cash-safe limits</h2>
      <p>
        Cash {money(result.totals.cash)} · inventory at cost{' '}
        {money(result.totals.inventoryCapital)} · bankroll{' '}
        {money(result.totals.bankroll)}. Inventory is not spendable cash.
      </p>
      <p>
        Ordinary items are capped at 10% of bankroll; exceptional returns with
        at least 10 verified sales and at most seven-day selling time can reach
        20%. Your lower personal limit always wins. Suggested baskets never
        exceed available cash; they do not reserve it.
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
        {feedback ||
          `${result.candidates.length} eligible · ${result.suggested.length} in the cash-safe suggested basket`}
      </p>
    </section>
  )
}
