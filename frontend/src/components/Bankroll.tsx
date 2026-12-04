import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Performance } from '@/components/Performance'
import { Calibration } from '@/components/Calibration'
import { Inventory } from '@/components/Inventory'
import type { Dataset } from '@/lib/dataset'
import {
  addTransaction,
  editTransaction,
  loadLedger,
  ledgerKey,
  ledgerTotals,
  money,
  parseLedger,
  parseMoney,
  purchaseCost,
  purchaseCategorySchema,
  type Ledger,
  type Transaction,
} from '@/lib/ledger'

function Amount({
  name,
  label,
  optional = false,
  value,
}: {
  name: string
  label: string
  optional?: boolean
  value?: number
}) {
  return (
    <label>
      {label} ($NZ)
      <input
        name={name}
        inputMode="decimal"
        required
        defaultValue={
          value !== undefined
            ? (value / 100).toFixed(2)
            : optional
              ? '0'
              : undefined
        }
        placeholder="0.00"
        pattern="[0-9]+(\.[0-9]{1,2})?"
      />
    </label>
  )
}

export function Bankroll({
  dataset,
  evidenceError,
  reloadEvidence,
}: {
  dataset: Dataset | null
  evidenceError: string | null
  reloadEvidence: () => void
}) {
  const [state, setState] = useState(loadLedger)
  const [kind, setKind] = useState<Transaction['kind']>('deposit')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState('')
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [recordEstimate, setRecordEstimate] = useState(false)
  const [pendingImport, setPendingImport] = useState<{
    ledger: Ledger
    original: string | null
  } | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const totals = ledgerTotals(state.ledger)

  function persist(ledger: Ledger, expected: string | null) {
    if (localStorage.getItem(ledgerKey) !== expected)
      throw new Error('Records changed in another tab. Reload before saving.')
    const stored = JSON.stringify(ledger)
    localStorage.setItem(ledgerKey, stored)
    setState({ ledger, stored, error: null })
  }

  function download(
    content = JSON.stringify(state.ledger, null, 2),
    suffix = 'backup',
  ) {
    const url = URL.createObjectURL(
      new Blob([content], { type: 'application/json' }),
    )
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `flipfinder-${suffix}-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name) ?? '')
    const amount = (name: string) => parseMoney(text(name))
    try {
      if (state.error) throw new Error(state.error)
      const base = {
        id: editing?.id ?? crypto.randomUUID(),
        date: text('date'),
        notes: text('notes'),
      }
      const platform = text('platform')
      const details: { url: string; platform?: Transaction['platform'] } = {
        url: text('url'),
        ...(platform === 'facebook' || platform === 'trademe'
          ? { platform }
          : {}),
      }
      const transaction: Transaction =
        kind === 'deposit' || kind === 'withdrawal'
          ? { ...base, kind, amount: amount('amount') }
          : kind === 'purchase'
            ? {
                ...base,
                ...details,
                kind,
                name: text('name'),
                price: amount('price'),
                delivery: amount('delivery'),
                repairs: amount('repairs'),
                other: amount('other'),
                ...(text('evidenceModel')
                  ? {
                      evidenceIdentity: {
                        model: text('evidenceModel'),
                        category: text('evidenceCategory'),
                        condition: text('evidenceCondition') as
                          'new' | 'good' | 'fair',
                        specifications: JSON.parse(
                          text('evidenceSpecifications') || '{}',
                        ),
                      },
                    }
                  : {}),
                category: purchaseCategorySchema.parse(text('category')),
                functional: data.get('functional') === 'on',
                preparation:
                  text('preparation') === 'cleaning' ? 'cleaning' : 'none',
                ...(text('workMinutes')
                  ? { workMinutes: Number(text('workMinutes')) }
                  : {}),
                ...(editing?.kind === 'purchase' && editing.estimate
                  ? { estimate: editing.estimate }
                  : !editing && text('estimateResale')
                    ? {
                        estimate: {
                          recordedAt: new Date().toISOString(),
                          resale: amount('estimateResale'),
                          sellingCosts: amount('estimateSellingCosts'),
                          acquisitionCost:
                            amount('price') +
                            amount('delivery') +
                            amount('other') +
                            amount('estimateRepairCost'),
                          repairCost: amount('estimateRepairCost'),
                          days: Number(text('estimateDays')),
                          workMinutes: Number(text('estimateMinutes')),
                        },
                      }
                    : {}),
              }
            : {
                ...base,
                ...details,
                kind,
                purchaseId: text('purchaseId'),
                price: amount('price'),
                fees: amount('fees'),
                delivery: amount('delivery'),
                other: amount('other'),
              }
      const ledger = editing
        ? editTransaction(state.ledger, transaction)
        : addTransaction(state.ledger, transaction)
      persist(ledger, state.stored)
      setError(null)
      setSuccess('Transaction saved in this browser.')
      form.reset()
      setEditing(null)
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
      <section
        className="opportunities ledger-section"
        aria-labelledby="backup-title"
      >
        <h2 id="backup-title">Keep a private backup</h2>
        <p>
          Exports contain your personal financial records. Store them privately.
          Imports replace this browser’s ledger only after full validation and
          confirmation. Version 1–6 backups migrate to version 7; unknown
          versions are rejected.
        </p>
        <div className="backup-actions">
          <Button
            type="button"
            onClick={() => download()}
            disabled={!!state.error}
          >
            Export backup
          </Button>
          <label>
            Preview backup to import
            <input
              type="file"
              accept="application/json,.json"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                setPendingImport(null)
                try {
                  if (file.size > 5_000_000)
                    throw new Error('Backup is too large.')
                  const ledger = parseLedger(JSON.parse(await file.text()))
                  setPendingImport({
                    ledger,
                    original: localStorage.getItem(ledgerKey),
                  })
                  setError(null)
                } catch {
                  setError(
                    'Backup rejected: malformed data, unsupported version or inconsistent balances. Existing records are unchanged.',
                  )
                }
              }}
            />
          </label>
        </div>
        {pendingImport && (
          <div className="form-feedback">
            <p>
              Replace with {pendingImport.ledger.transactions.length}{' '}
              transactions · bankroll{' '}
              {money(ledgerTotals(pendingImport.ledger).bankroll)}. A recovery
              copy of existing stored data will download first.
            </p>
            <div className="backup-actions">
              <Button
                onClick={() => {
                  try {
                    if (
                      localStorage.getItem(ledgerKey) !== pendingImport.original
                    )
                      throw new Error(
                        'Records changed during preview. Preview the backup again.',
                      )
                    if (pendingImport.original)
                      download(pendingImport.original, 'before-import')
                    persist(pendingImport.ledger, pendingImport.original)
                    setPendingImport(null)
                    setEditing(null)
                    setError(null)
                    setSuccess('Backup restored in this browser.')
                  } catch (cause) {
                    setError(
                      cause instanceof Error
                        ? cause.message
                        : 'Import could not be saved.',
                    )
                  }
                }}
              >
                Confirm replacement
              </Button>
              <Button onClick={() => setPendingImport(null)}>
                Cancel import
              </Button>
            </div>
          </div>
        )}
      </section>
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
            disabled={!!editing}
            value={kind}
            onChange={(event) => {
              const value = event.target.value
              if (
                value === 'deposit' ||
                value === 'withdrawal' ||
                value === 'purchase' ||
                value === 'sale'
              )
                setKind(value)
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
          key={`${kind}-${editing?.id ?? 'new'}`}
          ref={formRef}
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
              defaultValue={
                editing?.date ?? new Date().toLocaleDateString('en-CA')
              }
            />
          </label>
          {kind === 'deposit' || kind === 'withdrawal' ? (
            <Amount
              name="amount"
              label="Amount"
              value={
                editing && 'amount' in editing ? editing.amount : undefined
              }
            />
          ) : (
            <>
              {kind === 'purchase' ? (
                <label>
                  Item name
                  <input
                    name="name"
                    required
                    maxLength={300}
                    defaultValue={
                      editing?.kind === 'purchase' ? editing.name : ''
                    }
                  />
                </label>
              ) : (
                <label>
                  Unsold item
                  <select
                    name="purchaseId"
                    required
                    defaultValue={
                      editing?.kind === 'sale' ? editing.purchaseId : ''
                    }
                    aria-readonly={editing?.kind === 'sale'}
                  >
                    <option value="" disabled>
                      Select an item
                    </option>
                    {(editing?.kind === 'sale'
                      ? state.ledger.transactions.filter(
                          (item) =>
                            item.kind === 'purchase' &&
                            item.id === editing.purchaseId,
                        )
                      : totals.inventory
                    ).map(
                      (item) =>
                        item.kind === 'purchase' && (
                          <option value={item.id} key={item.id}>
                            {item.name} · {money(purchaseCost(item))}
                          </option>
                        ),
                    )}
                  </select>
                </label>
              )}
              <Amount
                name="price"
                label={kind === 'purchase' ? 'Purchase price' : 'Sale price'}
                value={
                  editing && 'price' in editing ? editing.price : undefined
                }
              />
              <Amount
                name="delivery"
                label={
                  kind === 'purchase' ? 'Inbound delivery' : 'Outbound delivery'
                }
                optional
                value={
                  editing && 'delivery' in editing
                    ? editing.delivery
                    : undefined
                }
              />
              {kind === 'purchase' ? (
                <Amount
                  name="repairs"
                  label="Repairs / materials"
                  optional
                  value={
                    editing?.kind === 'purchase' ? editing.repairs : undefined
                  }
                />
              ) : (
                <Amount
                  name="fees"
                  label="Selling fees"
                  optional
                  value={editing?.kind === 'sale' ? editing.fees : undefined}
                />
              )}
              <Amount
                name="other"
                label="Other expenses"
                optional
                value={
                  editing && 'other' in editing ? editing.other : undefined
                }
              />
              <label>
                Platform
                <select
                  name="platform"
                  required
                  defaultValue={editing?.platform ?? ''}
                >
                  <option value="" disabled>
                    Select platform (legacy: unknown)
                  </option>
                  <option value="facebook">Facebook Marketplace</option>
                  <option value="trademe">Trade Me</option>
                </select>
              </label>
              <label>
                Listing URL (optional)
                <input
                  name="url"
                  type="url"
                  defaultValue={editing?.url ?? ''}
                />
              </label>
              {kind === 'purchase' && (
                <>
                  <label>
                    Category
                    <select
                      name="category"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? (editing.category ?? 'other')
                          : 'other'
                      }
                    >
                      <option value="other">Other / not recorded</option>
                      <option value="camera">Camera</option>
                      <option value="bicycle">Bicycle</option>
                      <option value="electronics">Electronics</option>
                      <option value="computers">Computer equipment</option>
                      <option value="gaming">Gaming equipment</option>
                      <option value="furniture">Furniture</option>
                      <option value="appliances">Household appliances</option>
                      <option value="tools">Tools / power tools</option>
                      <option value="sports">Sporting equipment</option>
                      <option value="garden">Garden equipment</option>
                      <option value="musical_equipment">
                        Musical equipment
                      </option>
                    </select>
                  </label>
                  <label className="estimate-toggle">
                    <input
                      name="functional"
                      type="checkbox"
                      defaultChecked={
                        editing?.kind === 'purchase' &&
                        editing.functional === true
                      }
                    />
                    Confirmed functional practical goods (not art, decor,
                    speculative collectibles or specialist-authentication goods)
                  </label>
                  <label>
                    Preparation
                    <select
                      name="preparation"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? (editing.preparation ?? 'none')
                          : 'none'
                      }
                    >
                      <option value="none">None / not recorded</option>
                      <option value="cleaning">Simple cleaning</option>
                    </select>
                  </label>
                  <label>
                    Comparable model (optional)
                    <input
                      name="evidenceModel"
                      maxLength={300}
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? editing.evidenceIdentity?.model
                          : ''
                      }
                    />
                  </label>
                  <label>
                    Comparable category key
                    <input
                      name="evidenceCategory"
                      maxLength={100}
                      placeholder="cameras"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? editing.evidenceIdentity?.category
                          : ''
                      }
                    />
                  </label>
                  <label>
                    Comparable condition
                    <select
                      name="evidenceCondition"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? editing.evidenceIdentity?.condition
                          : 'good'
                      }
                    >
                      <option value="new">New</option>
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                    </select>
                  </label>
                  <label>
                    Exact specifications (JSON object)
                    <textarea
                      name="evidenceSpecifications"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? JSON.stringify(
                              editing.evidenceIdentity?.specifications ?? {},
                            )
                          : '{}'
                      }
                    />
                  </label>
                  <label>
                    Actual preparation minutes (optional)
                    <input
                      name="workMinutes"
                      type="number"
                      min="0"
                      max="1440"
                      step="1"
                      defaultValue={
                        editing?.kind === 'purchase'
                          ? editing.workMinutes
                          : undefined
                      }
                    />
                  </label>
                </>
              )}
            </>
          )}
          <label>
            Notes (optional)
            <textarea
              name="notes"
              maxLength={5000}
              defaultValue={editing?.notes ?? ''}
              rows={2}
            />
          </label>
          {kind === 'purchase' && !editing && (
            <fieldset className="estimate-fields">
              <legend>Original estimate (optional, frozen when saved)</legend>
              <label className="estimate-toggle">
                <input
                  type="checkbox"
                  checked={recordEstimate}
                  onChange={(event) => setRecordEstimate(event.target.checked)}
                />
                Record a manual original estimate
              </label>
              <p>
                Manual estimate, not verified market evidence. Historical
                records cannot acquire a new original estimate through editing.
              </p>
              {recordEstimate && (
                <>
                  <Amount name="estimateResale" label="Estimated resale" />
                  <Amount
                    name="estimateSellingCosts"
                    label="Estimated selling costs"
                    optional
                  />
                  <Amount
                    name="estimateRepairCost"
                    label="Estimated repair / material cost"
                    optional
                  />
                  <label>
                    Estimated holding days
                    <input
                      name="estimateDays"
                      type="number"
                      min="1"
                      max="3650"
                      step="1"
                      defaultValue="7"
                    />
                  </label>
                  <label>
                    Estimated preparation minutes
                    <input
                      name="estimateMinutes"
                      type="number"
                      min="0"
                      max="1440"
                      step="1"
                      defaultValue="0"
                    />
                  </label>
                </>
              )}
            </fieldset>
          )}
          <div className="form-actions">
            <Button type="submit">
              {editing ? 'Save changes' : `Confirm ${kind}`}
            </Button>
            {editing && (
              <Button
                type="button"
                onClick={() => {
                  setEditing(null)
                  setError(null)
                }}
              >
                Cancel edit
              </Button>
            )}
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
      <Inventory
        ledger={state.ledger}
        dataset={dataset}
        evidenceError={evidenceError}
        reloadEvidence={reloadEvidence}
      />
      <Performance ledger={state.ledger} />
      <Calibration ledger={state.ledger} />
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
                <span>
                  {entry.platform === 'facebook'
                    ? 'Facebook Marketplace'
                    : entry.platform === 'trademe'
                      ? 'Trade Me'
                      : 'Platform not recorded'}
                  {entry.kind === 'purchase'
                    ? totals.inventory.some((item) => item.id === entry.id)
                      ? ' · Unsold'
                      : ' · Sold'
                    : ''}
                  {entry.notes ? ` · ${entry.notes}` : ''}{' '}
                  {entry.url && (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="listing-link"
                    >
                      Original listing ↗
                    </a>
                  )}
                </span>
                <Button
                  onClick={() => {
                    setEditing(entry)
                    setKind(entry.kind)
                    setError(null)
                    setSuccess('')
                    requestAnimationFrame(() =>
                      formRef.current?.querySelector('input')?.focus(),
                    )
                  }}
                  aria-label={`Edit ${entry.kind} ${entry.date}${entry.kind === 'purchase' ? ` ${entry.name}` : ''}`}
                >
                  Edit
                </Button>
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
