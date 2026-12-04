import { useState } from 'react'
import { LockKeyhole, Trophy } from 'lucide-react'
import { achievements } from '@/lib/achievements'
import { loadLedger, money } from '@/lib/ledger'

export function Achievements() {
  const [state] = useState(loadLedger)
  const items = achievements(state.ledger)
  return (
    <section
      className="opportunities ledger-section"
      aria-labelledby="achievements-title"
    >
      <h2 id="achievements-title">
        Your milestones{' '}
        <span className="count">
          {items.filter((item) => item.unlockedOn).length} / {items.length}{' '}
          unlocked
        </span>
      </h2>
      <p>
        Derived privately from your recorded results. Unlock dates are the first
        qualifying transaction date. Later losses do not undo an earned
        milestone; editing or replacing history recalculates every unlock and
        can remove it. Missing category or cleaning records never count as
        evidence.
      </p>
      {state.error && <p role="alert">{state.error}</p>}
      <ul className="achievement-list">
        {items.map((item) => (
          <li key={item.id}>
            {item.unlockedOn ? (
              <Trophy aria-hidden="true" size={22} />
            ) : (
              <LockKeyhole aria-hidden="true" size={22} />
            )}
            <div>
              <h3>{item.name}</h3>
              <p>{item.rule}</p>
              <label htmlFor={`achievement-${item.id}`}>
                {item.unlockedOn ? `Unlocked ${item.unlockedOn}` : 'Locked'} ·{' '}
                {item.id === 'profit'
                  ? `${money(item.progress)} / ${money(item.target)}`
                  : `${item.progress} / ${item.target}${item.id === 'bankroll' ? '%' : ''}`}
              </label>
              <progress
                id={`achievement-${item.id}`}
                value={item.progress}
                max={item.target}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
