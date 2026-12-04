import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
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
            <ArrowUpRight size={22} />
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
                  <span>Expected net profit / day</span>
                  <strong className="profit-value">
                    — <small>$NZ / day</small>
                  </strong>
                  <p>Ranked after valuation and cash checks</p>
                </div>
                <div>
                  <span>Discovery status</span>
                  <strong>
                    {error
                      ? 'Unavailable'
                      : !dataset
                        ? 'Loading…'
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
              <section
                className="opportunities"
                aria-labelledby="opportunities-title"
              >
                <div className="section-heading">
                  <h2 id="opportunities-title">
                    Daily opportunities <span className="count">0 ranked</span>
                  </h2>
                  <ListFilter size={18} aria-hidden="true" />
                </div>
                <div className="empty-state" role={error ? 'alert' : 'status'}>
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
              <div className="principle">
                <CircleHelp size={18} />
                <p>
                  <strong>Profit is only useful if it’s realistic.</strong>{' '}
                  Purchase costs, delivery, fees and minor repairs will all
                  count. Asking prices alone won’t be treated as verified sales.
                </p>
              </div>
            </>
          ) : (
            <section className="opportunities">
              <div className="empty-state">
                <span className="empty-icon">
                  {section === 'bankroll' ? (
                    <Wallet size={30} />
                  ) : (
                    <Trophy size={30} />
                  )}
                </span>
                <h2>
                  {section === 'bankroll'
                    ? 'Your ledger starts with your first deposit.'
                    : 'First Blood is waiting.'}
                </h2>
                <p>
                  {section === 'bankroll'
                    ? 'Bankroll tracking is next in development. Personal financial records will stay in this browser, with export and import backups.'
                    : 'Achievements will unlock from completed flips. No invented progress, just the bargains you actually land.'}
                </p>
                <span className="outline-label">
                  Planned feature · not yet available
                </span>
              </div>
            </section>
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
