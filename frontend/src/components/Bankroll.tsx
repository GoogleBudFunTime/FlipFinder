import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  addTransaction,
  emptyLedger,
  ledgerKey,
  ledgerTotals,
  money,
  parseLedger,
  parseMoney,
  purchaseCost,
  type Ledger,
  type Transaction,
} from '@/lib/ledger'

function loadLedger(): {
  ledger: Ledger
  stored: string | null
  error: string | null
} {
  try {
    const stored = localStorage.getItem(ledgerKey)
    return {
      ledger: stored ? parseLedger(JSON.parse(stored)) : emptyLedger,
      stored,
      error: null,
    }
  } catch {
    return {
      ledger: emptyLedger,
      stored: null,
      error:
        'Saved records could not be read. They have not been overwritten. Restore access to browser storage or recover your backup before recording more activity.',
    }
  }
}

function Amount({
  name,
  label,
  optional = false,
}: {
  name: string
  label: string
  optional?: boolean
}) {
  return (
    <label>
      {label} ($NZ)
      <input
        name={name}
        inputMode="decimal"
        required
        defaultValue={optional ? '0' : undefined}
        placeholder="0.00"
        pattern="[0-9]+(\.[0-9]{1,2})?"
      />
    </label>
  )
}

export function Bankroll() {
  const [state, setState] = useState(loadLedger)
  const [kind, setKind] = useState<Transaction['kind']>('deposit')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState('')
  const totals = ledgerTotals(state.ledger)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name) ?? '')
    const amount = (name: string) => parseMoney(text(name))
    try {
      if (state.error) throw new Error(state.error)
      if (localStorage.getItem(ledgerKey) !== state.stored)
        throw new Error(
          'Records changed in another tab. Reload before recording this transaction.',
        )
      const base = { id: crypto.randomUUID(), date: text('date') }
      const transaction: Transaction =
        kind === 'deposit' || kind === 'withdrawal'
          ? { ...base, kind, amount: amount('amount') }
          : kind === 'purchase'
            ? {
                ...base,
                kind,
                name: text('name'),
                price: amount('price'),
                delivery: amount('delivery'),
                repairs: amount('repairs'),
                other: amount('other'),
              }
            : {
                ...base,
                kind,
                purchaseId: text('purchaseId'),
                price: amount('price'),
                fees: amount('fees'),
                delivery: amount('delivery'),
                other: amount('other'),
              }
      const ledger = addTransaction(state.ledger, transaction)
      const stored = JSON.stringify(ledger)
      localStorage.setItem(ledgerKey, stored)
      setState({ ledger, stored, error: null })
      setError(null)
      setSuccess('Transaction saved in this browser.')
      form.reset()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Transaction could not be saved. Your records have not changed.',
      )
      setSuccess('')
    }
  }

  return (
    <div className="ledger">
      <p className="local-notice">
        Browser-local records · This is not an authenticated account. Keep this
        browser’s data safe; clearing site data removes your ledger.
      </p>
      {state.error && (
        <p role="alert" className="form-feedback">
          {state.error}
        </p>
      )}
      <dl className="ledger-totals">
        {Object.entries({
          'Total bankroll': totals.bankroll,
          'Available cash': totals.cash,
          'Inventory at cost': totals.inventoryCapital,
          'Realised profit': totals.realisedProfit,
          Deposits: totals.deposits,
          Withdrawals: totals.withdrawals,
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{money(value)}</dd>
          </div>
        ))}
      </dl>
      <section
        className="opportunities ledger-section"
        aria-labelledby="record-title"
      >
        <h2 id="record-title">Record a transaction</h2>
        <p>
          Purchase, inbound delivery, repair and other acquisition costs stay in
          inventory at cost until sold. Selling costs reduce proceeds and
          realised profit.
        </p>
        <label className="transaction-kind">
          Transaction type
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as Transaction['kind'])
              setError(null)
              setSuccess('')
            }}
          >
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="purchase">Purchase</option>
            <option value="sale">Sale</option>
          </select>
        </label>
        <form
          key={kind}
          onSubmit={submit}
          className="ledger-form"
          aria-describedby="transaction-feedback"
        >
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              defaultValue={new Date().toLocaleDateString('en-CA')}
            />
          </label>
          {kind === 'deposit' || kind === 'withdrawal' ? (
            <Amount name="amount" label="Amount" />
          ) : (
            <>
              {kind === 'purchase' ? (
                <label>
                  Item name
                  <input name="name" required maxLength={300} />
                </label>
              ) : (
                <label>
                  Unsold item
                  <select name="purchaseId" required defaultValue="">
                    <option value="" disabled>
                      Select an item
                    </option>
                    {totals.inventory.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name} · {money(purchaseCost(item))}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Amount
                name="price"
                label={kind === 'purchase' ? 'Purchase price' : 'Sale price'}
              />
              <Amount
                name="delivery"
                label={
                  kind === 'purchase' ? 'Inbound delivery' : 'Outbound delivery'
                }
                optional
              />
              {kind === 'purchase' ? (
                <Amount name="repairs" label="Repairs / materials" optional />
              ) : (
                <Amount name="fees" label="Selling fees" optional />
              )}
              <Amount name="other" label="Other expenses" optional />
            </>
          )}
          <div className="form-actions">
            <Button type="submit">Confirm {kind}</Button>
          </div>
        </form>
        <div id="transaction-feedback">
          {error && (
            <p role="alert" className="form-feedback">
              {error}
            </p>
          )}
          {success && <p role="status">{success}</p>}
        </div>
      </section>
      <section
        className="opportunities ledger-section"
        aria-labelledby="inventory-title"
      >
        <h2 id="inventory-title">
          Inventory{' '}
          <span className="count">{totals.inventory.length} unsold</span>
        </h2>
        {totals.inventory.length ? (
          <ul className="record-list">
            {totals.inventory.map((item) => (
              <li key={item.id}>
                <strong>{item.name}</strong>
                <span>
                  Bought {item.date} · {money(purchaseCost(item))} at cost
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No inventory yet. Record a purchase after adding available cash.
          </p>
        )}
      </section>
      <section
        className="opportunities ledger-section"
        aria-labelledby="history-title"
      >
        <h2 id="history-title">Transaction history</h2>
        {totals.transactions.length ? (
          <ol className="record-list">
            {[...totals.transactions].reverse().map((entry) => (
              <li key={entry.id}>
                <strong>
                  {entry.kind === 'purchase'
                    ? entry.name
                    : entry.kind === 'sale'
                      ? 'Sale'
                      : entry.kind === 'deposit'
                        ? 'Deposit'
                        : 'Withdrawal'}
                </strong>
                <span>
                  {entry.date} ·{' '}
                  {money(
                    entry.kind === 'deposit' || entry.kind === 'withdrawal'
                      ? entry.amount
                      : entry.kind === 'purchase'
                        ? purchaseCost(entry)
                        : entry.price -
                          entry.fees -
                          entry.delivery -
                          entry.other,
                  )}
                  {entry.kind === 'sale' ? ' net proceeds' : ''}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p>Your history starts with your first deposit.</p>
        )}
      </section>
    </div>
  )
}
