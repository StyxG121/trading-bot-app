import { useCallback, useEffect, useState } from 'react'
import { readMode, writeMode } from '../lib/storage.ts'

export type Tab = 'swing' | 'home' | 'agents' | 'activity' | 'calendar' | 'learning' | 'alerts'
export type Mode = 'paper' | 'real'

function parseTab(value: string | null): Tab {
  // 15 Dec 2026 (owner t199u): Home and Alert coins tabs removed from the app; old links fall back to Swing.
  if (value === 'agents' || value === 'activity' || value === 'calendar' || value === 'learning' || value === 'swing') return value
  return 'swing' // 15 Dec 2026: BTC/ETH/SOL swing tab is the default (owner pivot)
}

function parseMode(value: string | null): Mode {
  if (value === 'real' || value === 'paper') return value
  return readMode()
}

function readRoute(): { tab: Tab; mode: Mode } {
  const params = new URLSearchParams(window.location.search)
  return { tab: parseTab(params.get('tab')), mode: parseMode(params.get('mode')) }
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const sync = () => setRoute(readRoute())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  const navigate = useCallback((next: Partial<{ tab: Tab; mode: Mode }>, replace = false) => {
    const current = readRoute()
    const tab = next.tab ?? current.tab
    const mode = next.mode ?? current.mode
    writeMode(mode)
    const params = new URLSearchParams(window.location.search)
    params.set('tab', tab)
    params.set('mode', mode)
    const url = `${window.location.pathname}?${params.toString()}`
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
    setRoute({ tab, mode })
  }, [])

  return { ...route, navigate }
}
