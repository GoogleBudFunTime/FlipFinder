import { useEffect, useState } from 'react'
import {
  CircleHelp,
  ListFilter,
  Moon,
  ScanLine,
  Sun,
  Trophy,
  Wallet,
} from 'lucide-react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Bankroll } from '@/components/Bankroll'
import { Achievements } from '@/components/Achievements'
import { Discovery } from '@/components/Discovery'
import { FlipLogo } from '@/components/FlipLogo'
import { loadDataset, type Dataset } from '@/lib/dataset'

type Section = 'discover' | 'bankroll' | 'achievements'
const useView = create<{
  section: Section
  setSection: (section: Section) => void
}>((set) => ({
  section: 'discover',
  setSection: (section) => set({ section }),
}))

const sections = [
  { id: 'discover', label: 'FlipFind List', icon: ScanLine },
  { id: 'bankroll', label: 'Bankroll & Flip Log', icon: Wallet },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
] as const

export default function App() {
  const { section, setSection } = useView()
  const [dark, setDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    const controller = new AbortController()
    loadDataset(controller.signal)
      .then((data) => {
        setDataset(data)
        setError(null)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Discovery data could not be loaded. Please try again.')
      })
    return () => controller.abort()
  }, [attempt])

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar">
        <a
          className="brand"
          href={import.meta.env.BASE_URL}
          aria-label="FlipFinder home"
        >
          <span className="brand-icon">
            <FlipLogo size={22} />
          </span>
          FlipFinder<span className="beta">EARLY ACCESS</span>
        </a>
        <Button
          onClick={() => setDark(!dark)}
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </Button>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <p className="eyebrow">YOUR WORKSPACE</p>
          <nav aria-label="Main navigation">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={section === id ? 'nav-item active' : 'nav-item'}
                aria-current={section === id ? 'page' : undefined}
                onClick={() => setSection(id)}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="status-dot" />
            New Zealand only<p>Facebook Marketplace & Trade Me</p>
            <span>All amounts in $NZ</span>
          </div>
        </aside>
        <main id="main" tabIndex={-1}>
          <div className="breadcrumb">
            Workspace <span>/</span>{' '}
            {sections.find((item) => item.id === section)?.label}
          </div>
          <div className="page-heading">
            <div>
              <p className="eyebrow">BUY SMART. FLIP BETTER.</p>
              <h1>
                {section === 'discover'
                  ? 'Find your next flip.'
                  : section === 'bankroll'
                    ? 'Every dollar, accounted for.'
                    : 'Small flips. Big milestones.'}
              </h1>
              <p className="description">
                {section === 'discover'
                  ? 'Conservative opportunities. Realistic returns. Less cash sitting on a shelf.'
                  : section === 'bankroll'
                    ? 'A clear picture of your cash, inventory and realised profit.'
                    : 'A little recognition for making second-hand work harder.'}
              </p>
            </div>
            <span className="region-label">NZ / NZD</span>
          </div>
          {section === 'discover' ? (
            <>
              <div className="summary-strip">
                <div>
                  <span>Valuation basis</span>
                  <strong className="profit-value">
                    Conservative evidence
                  </strong>
                  <p>Personalised net profit/day is shown on eligible items</p>
                </div>
                <div>
                  <span>Discovery status</span>
                  <strong>
                    {error
                      ? 'Unavailable'
                      : !dataset
                        ? 'Loading…'
                        : dataset.source_status === 'imported'
                          ? 'Imported evidence'
                          : dataset.source_status === 'partial'
                            ? 'Partial fetch — check sources'
                            : dataset.source_status === 'collected'
                              ? 'Fetched public sample'
                              : 'Awaiting first scan'}
                  </strong>
                  <p>
                    Last completed scan:{' '}
                    {dataset?.last_scan_completed_at
                      ? new Date(dataset.last_scan_completed_at).toLocaleString(
                          'en-NZ',
                        )
                      : 'not yet available'}
                  </p>
                </div>
              </div>
              {(!dataset || error) && (
                <section
                  className="opportunities"
                  aria-labelledby="opportunities-title"
                >
                  <div className="section-heading">
                    <h2 id="opportunities-title">
                      Daily opportunities{' '}
                      <span className="count">0 ranked</span>
                    </h2>
                    <ListFilter size={18} aria-hidden="true" />
                  </div>
                  <div
                    className="empty-state"
                    role={error ? 'alert' : 'status'}
                  >
                    <span className="empty-icon">
                      <ScanLine size={30} />
                    </span>
                    <h3>
                      {error
                        ? 'Let’s try that again.'
                        : !dataset
                          ? 'Loading discovery data…'
                          : 'Your next opportunity starts here.'}
                    </h3>
                    <p>
                      {error ??
                        'Marketplace collection and valuation are being connected. Only evidence-backed, cash-checked opportunities will appear in this list.'}
                    </p>
                    {error && (
                      <Button onClick={() => setAttempt(attempt + 1)}>
                        Retry loading
                      </Button>
                    )}
                    {dataset && !error && (
                      <span className="outline-label">
                        {dataset.listings.length
                          ? `${dataset.listings.length} imported listings · valuation pending`
                          : 'No live marketplace scan has run'}
                      </span>
                    )}
                  </div>
                </section>
              )}
              {dataset && !error && <Discovery dataset={dataset} />}
              <div className="principle">
                <CircleHelp size={18} />
                <p>
                  <strong>Profit is only useful if it’s realistic.</strong>{' '}
                  Purchase costs, delivery, fees and minor repairs all count.
                  Asking prices alone are never treated as verified sales.
                </p>
              </div>
            </>
          ) : section === 'bankroll' ? (
            <Bankroll
              dataset={dataset}
              evidenceError={error}
              reloadEvidence={() => setAttempt((value) => value + 1)}
            />
          ) : (
            <Achievements />
          )}
          <footer>
            Built for the daily hunt.
            <span>Personal-first · No notifications</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
