import { useEffect, useState } from 'react'

// Alert coins: separate PAPER TEST TRACK fed by public/data/alert_track.json (written by
// learning/explosive/alert_track/alert_track.py). Not the main paper book. Never a "sure thing".

type Row = Record<string, unknown>
type Track = {
  asOf: string | null
  disclaimer: string | null
  rules: Row
  bankroll: number | null
  equity: number | null
  open: Row[]
  closed: Row[]
  skipped: Row[]
  summary: Row
  bySignal: Record<string, Row>
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof x === 'object') : [])

function parse(json: unknown): Track {
  const d = (json && typeof json === 'object' ? json : {}) as Row
  const bySignal: Record<string, Row> = {}
  const bs = d.summary_by_signal
  if (bs && typeof bs === 'object') for (const [k, v] of Object.entries(bs as Row)) if (v && typeof v === 'object') bySignal[k] = v as Row
  return {
    asOf: str(d.as_of_vienna),
    disclaimer: str(d.disclaimer),
    rules: (d.rules && typeof d.rules === 'object' ? d.rules : {}) as Row,
    bankroll: num(d.bankroll_sol),
    equity: num(d.equity_sol),
    open: rows(d.open),
    closed: rows(d.closed),
    skipped: rows(d.skipped),
    summary: (d.summary && typeof d.summary === 'object' ? d.summary : {}) as Row,
    bySignal,
  }
}

function dataUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base.endsWith('/') ? base : `${base}/`}data/alert_track.json`
}

function pct(v: number | null, digits = 1): string {
  if (v == null) return '—'
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}%`
}
function sol(v: number | null): string {
  if (v == null) return '—'
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}`
}
function mcap(v: number | null): string {
  if (v == null) return '—'
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`
  return `$${Math.round(v / 1e3)}k`
}
function shortTime(v: unknown): string {
  const s = str(v)
  if (!s) return '—'
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/)
  if (!m) return s
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[4]}:${m[5]}`
}
function tone(v: number | null): string {
  return v == null || v === 0 ? 'text-[#e8f4ff]' : v < 0 ? 'text-[#ff4d6d]' : 'text-[#3dff9a]'
}
function exitText(reason: string | null): string {
  switch (reason) {
    case 'SL': return 'stop −7%'
    case 'TRAIL': return 'trail'
    case 'BE': return 'breakeven'
    case 'TP2': return 'TP2 +100%'
    case 'FADE': return '4h fade'
    case 'TIME': return '48h time'
    default: return reason ?? '—'
  }
}

export function AlertCoinsScreen() {
  const [track, setTrack] = useState<Track | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(dataUrl(), { cache: 'no-store' })
        if (!res.ok) throw new Error(`Alert-track data returned ${res.status}`)
        const parsed = parse(await res.json())
        if (!cancelled) {
          setTrack(parsed)
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load the alert-track data')
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  const s = track?.summary ?? {}
  const pf = s.profit_factor
  return (
    <div className="hud-enter space-y-6 px-4 pt-2 pb-6 lg:px-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8aa0b8] uppercase">Alert coins</p>
        <p className="mt-1 text-3xl font-semibold">{track?.equity != null ? `${track.equity.toFixed(3)} SOL` : '—'}</p>
        <p className="mt-1 text-xs text-[#8aa0b8]">
          Paper test track · separate from the main book{track?.asOf ? ` · ${track.asOf}` : ''}
        </p>
      </div>
      <p className="rounded-2xl bg-[#2a210c] px-3 py-2 text-xs leading-snug text-[#f0b429]">
        {track?.disclaimer ?? 'Paper test only. Alert coins are early-trend signals, never sure things.'}
      </p>
      {error ? (
        <p role="alert" className="rounded-xl bg-[#2a1416] px-3 py-2 text-xs text-[#ffb4ba]">
          {error}
        </p>
      ) : null}
      {!track && !error ? <p className="text-sm text-[#8aa0b8]">Loading alert track…</p> : null}

      {track ? (
        <>
          <section>
            <h2 className="text-[15px] font-semibold">Summary (closed trades)</h2>
            <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-2 hud-panel rounded-2xl px-3 py-2.5 ring-1 ring-white/6">
              {(
                [
                  ['Closed', num(s.n) == null ? '—' : String(s.n)],
                  ['Win rate', num(s.win_rate_pct) == null ? '—' : `${num(s.win_rate_pct)!.toFixed(1)}%`],
                  ['Net', `${sol(num(s.net_sol))} SOL`],
                  ['PF', pf == null ? '—' : typeof pf === 'number' ? pf.toFixed(2) : String(pf)],
                  ['Avg win', `${sol(num(s.avg_win_sol))} SOL`],
                  ['Avg loss', `${sol(num(s.avg_loss_sol))} SOL`],
                  ['Max DD', num(s.max_dd_sol) == null ? '—' : `${num(s.max_dd_sol)!.toFixed(3)} SOL`],
                  ['Open', String(track.open.length)],
                  ['Bankroll', track.bankroll == null ? '—' : `${track.bankroll.toFixed(3)} SOL`],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] font-semibold tracking-wide text-[#8aa0b8] uppercase">{label}</dt>
                  <dd className="mt-0.5 text-xs font-semibold tabular-nums text-[#e8f4ff]">{value}</dd>
                </div>
              ))}
            </dl>
            {Object.keys(track.bySignal).length > 0 ? (
              <ul className="mt-2 space-y-1">
                {Object.entries(track.bySignal).map(([k, v]) => (
                  <li key={k} className="text-[11px] text-[#8aa0b8]">
                    {k === 'alert' ? 'Alerts' : k === 'morning' ? 'Morning high-% picks' : k}: n {String(v.n ?? 0)} · win{' '}
                    {num(v.win_rate_pct) == null ? '—' : `${num(v.win_rate_pct)!.toFixed(0)}%`} · net {sol(num(v.net_sol))} SOL
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2 text-[11px] leading-snug text-[#6d8298]">
              {num(track.rules.size_pct) ?? 10}% of a {num(track.rules.bankroll_sol) ?? 10} SOL paper bankroll per entry · max{' '}
              {num(track.rules.max_open) ?? 6} open · costs {num(track.rules.cost_rt_pct) ?? 2.77}% round trip · same exits as the main bot
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold">Open positions</h2>
            <div className="mt-2 overflow-hidden hud-panel rounded-2xl ring-1 ring-white/6">
              {track.open.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-[#8aa0b8]">No open alert-coin positions</p>
              ) : (
                <ul>
                  {track.open.map((p, i) => {
                    const pl = num(p.pnl_pct)
                    return (
                      <li key={str(p.id) ?? i} className="flex items-start justify-between gap-3 border-t border-white/5 px-3 py-2.5 first:border-t-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {str(p.link) ? (
                              <a href={str(p.link)!} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                                {str(p.symbol) ?? '—'}
                              </a>
                            ) : (
                              (str(p.symbol) ?? '—')
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#8aa0b8]">
                            {shortTime(p.entry_vienna)} · mcap {mcap(num(p.entry_mcap))}
                            <span className="text-[#6d8298]"> · </span>
                            <span className="rounded-full bg-white/6 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#c5d4e4]">
                              {(str(p.alert_types) ?? '—').replace('+', ' + ')}
                            </span>
                            {p.backfilled ? <span className="ml-1 text-[10px] text-[#f0b429]">· backfilled</span> : null}
                            {p.path_missing ? <span className="ml-1 text-[10px] text-[#f0b429]">· path data missing</span> : null}
                            {p.tp0_done ? <span className="ml-1 text-[10px] text-[#3dff9a]">TP0 ✓</span> : null}
                            {p.tp1_done ? <span className="ml-1 text-[10px] text-[#3dff9a]">TP1 ✓</span> : null}
                          </p>
                        </div>
                        <div className={`shrink-0 text-right tabular-nums ${tone(pl)}`}>
                          <p className="text-sm font-semibold">{pct(pl)}</p>
                          <p className="text-[11px] font-medium">{sol(num(p.pnl_sol))} SOL</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold">Closed trades</h2>
            <div className="mt-2 overflow-hidden hud-panel rounded-2xl ring-1 ring-white/6">
              {track.closed.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-[#8aa0b8]">No closed trades yet</p>
              ) : (
                <ul>
                  {track.closed.map((t, i) => {
                    const pl = num(t.pnl_pct)
                    return (
                      <li key={str(t.id) ?? i} className="flex items-start justify-between gap-3 border-t border-white/5 px-3 py-2.5 first:border-t-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{str(t.symbol) ?? '—'}</p>
                          <p className="mt-0.5 text-[11px] text-[#8aa0b8]">
                            {shortTime(t.entry_vienna)} → {shortTime(t.exit_vienna)}
                            <span className="text-[#6d8298]"> · </span>
                            {exitText(str(t.exit_reason))}
                            <span className="text-[#6d8298]"> · </span>
                            {(str(t.alert_types) ?? '—').replace('+', ' + ')}
                            {t.backfilled ? <span className="ml-1 text-[10px] text-[#f0b429]">· backfilled</span> : null}
                            {t.path_missing ? <span className="ml-1 text-[10px] text-[#f0b429]">· path data missing</span> : null}
                          </p>
                        </div>
                        <div className={`shrink-0 text-right tabular-nums ${tone(num(t.pnl_sol) ?? pl)}`}>
                          <p className="text-sm font-semibold">{pct(pl)}</p>
                          <p className="text-[11px] font-medium">{sol(num(t.pnl_sol))} SOL</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>

          {track.skipped.length > 0 ? (
            <section>
              <h2 className="text-[15px] font-semibold">Not bought</h2>
              <ul className="mt-2 space-y-1">
                {track.skipped.map((k, i) => (
                  <li key={i} className="text-[11px] text-[#8aa0b8]">
                    {str(k.symbol) ?? '—'} · {shortTime(k.signal_vienna)} ·{' '}
                    {k.reason === 'SKIPPED_MAX_OPEN' ? 'max 6 open' : k.reason === 'MISSED_LATE' ? 'first price too late' : String(k.reason ?? '')}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
