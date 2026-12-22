import { RefreshCw, Settings } from 'lucide-react'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { BottomNav } from './components/BottomNav.tsx'
import { StatusBeacon } from './components/hud/StatusBeacon.tsx'
import { SettingsSheet } from './components/SettingsSheet.tsx'
import { Button } from './components/ui/button.tsx'
import { useRoute } from './hooks/useRoute.ts'
import { useSnapshot } from './hooks/useSnapshot.ts'
import { useSolPrice } from './hooks/useSolPrice.ts'
import { formatViennaClock } from './lib/format.ts'
import { readShowUsd } from './lib/storage.ts'
import { ActivityScreen } from './screens/ActivityScreen.tsx'
import { AgentsScreen } from './screens/AgentsScreen.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { CalendarScreen } from './screens/CalendarScreen.tsx'
import { LearningScreen } from './screens/LearningScreen.tsx'
import { AlertCoinsScreen } from './screens/AlertCoinsScreen.tsx'
import { SwingScreen } from './screens/SwingScreen.tsx'

export default function App() {
  return (
    <Boundary>
      <Shell />
    </Boundary>
  )
}

function Shell() {
  const { tab, mode, navigate } = useRoute()
  const snap = useSnapshot()
  const solUsd = useSolPrice()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [showUsd, setShowUsd] = useState(readShowUsd)
  const book = mode === 'real' ? snap.view?.real : snap.view?.paper

  useEffect(() => {
    const sync = () => setShowUsd(readShowUsd())
    window.addEventListener('tb-usd-changed', sync)
    return () => window.removeEventListener('tb-usd-changed', sync)
  }, [])

  return (
    <div className="hud-shell">
      <div className="hud-scan" aria-hidden />
      <div className="hud-layer mx-auto min-h-dvh w-full max-w-[480px] pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:max-w-[1180px]">
        <header className="sticky top-0 z-20 border-b border-[#3de7ff]/12 bg-[#03070d]/78 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Mark />
            <p className="text-[15px] font-semibold tracking-tight">Trading Bot</p>
            <div className="ml-auto flex items-center gap-1">
              <div className="flex rounded-full bg-white/6 p-0.5 text-xs font-semibold ring-1 ring-[#3de7ff]/15">
                {(['paper', 'real'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={mode === item}
                    onClick={() => navigate({ mode: item })}
                    className={`rounded-full px-2.5 py-1 capitalize ${mode === item ? 'bg-[#3de7ff] text-[#031018]' : 'text-[#8aa0b8]'}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="icon" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
                <Settings />
              </Button>
            </div>
          </div>
          <div className="mt-1.5">
            <StatusBeacon
              label={mode === 'real' ? 'STANDBY / REAL BOOK' : 'ONLINE / PAPER ENGINE ACTIVE'}
              tone={mode === 'real' ? 'alert' : 'live'}
            />
          </div>
          <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[#8aa0b8] tabular-nums">
            <p>
              Updated {snap.view?.asOfLabel ?? (snap.fetchedAt ? formatViennaClock(snap.fetchedAt) : snap.loading ? '…' : '—')} Vienna
              {snap.fetchedAt ? <span> · synced {formatViennaClock(snap.fetchedAt)}</span> : null}
            </p>
            <button type="button" className="ml-auto text-[#c5d4e4]" aria-label="Refresh snapshot" onClick={snap.refresh}>
              <RefreshCw size={14} className={snap.loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {snap.view?.modeNote ? (
          <p className="mx-4 mt-2 rounded-full bg-[#2a210c] px-3 py-1 text-center text-[11px] font-semibold tracking-wide text-[#f0b429] ring-1 ring-[#f0b429]/25">
            {snap.view.modeNote}
          </p>
        ) : null}
        {snap.error ? (
          <p role="alert" className="mx-4 mt-2 rounded-xl bg-[#2a1416] px-3 py-2 text-xs text-[#ffb4ba]">
            {snap.error}
            {snap.view ? ' Showing the last good snapshot.' : ''}
          </p>
        ) : null}

        {!snap.view && snap.loading ? <p className="px-4 py-8 text-sm text-[#8aa0b8]">Loading snapshot…</p> : null}
        {!snap.view && snap.error ? (
          <div className="px-4 py-8">
            <Button onClick={snap.refresh}>Retry</Button>
          </div>
        ) : null}

        {snap.view && book && tab === 'home' ? (
          <HomeScreen
            book={book}
            mode={mode}
            anchor={snap.view.asOfMs}
            solUsd={solUsd}
            showUsd={showUsd}
            onSeeAll={() => navigate({ tab: 'activity' })}
          />
        ) : null}
        {book && tab === 'agents' ? <AgentsScreen book={book} /> : null}
        {book && tab === 'activity' ? <ActivityScreen book={book} /> : null}
        {book && tab === 'calendar' ? <CalendarScreen days={book.dailyPnl} asOfMs={snap.view?.asOfMs ?? null} /> : null}
        {snap.view && tab === 'learning' ? <LearningScreen learning={snap.view.learning} /> : null}
        {tab === 'alerts' ? <AlertCoinsScreen /> : null}
        {tab === 'swing' ? <SwingScreen /> : null}

        <BottomNav tab={tab} onChange={(next) => navigate({ tab: next })} />
        <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} url={snap.url} />
      </div>
    </div>
  )
}

function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
      <rect width="22" height="22" rx="6" fill="#071422" />
      <path d="M4 14.5 8.2 11l3 2.2L18 6" fill="none" stroke="#3de7ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18" cy="6" r="1.4" fill="#3dff9a" />
    </svg>
  )
}

class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : 'The dashboard failed to render.' }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-[480px] p-4 text-sm">
          <p className="font-semibold">Trading Bot hit a render error.</p>
          <p className="mt-2 text-[#ffb4ba]">{this.state.error}</p>
        </div>
      )
    }
    return this.props.children
  }
}
