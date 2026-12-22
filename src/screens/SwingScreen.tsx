import { useEffect, useState } from 'react'
import { AnimatedNumber } from '../components/hud/AnimatedNumber.tsx'
import { GateGauge } from '../components/hud/GateGauge.tsx'
import { HudPanel } from '../components/hud/HudPanel.tsx'
import { HUD } from '../lib/hud.ts'

// BTC / ETH / SOL long-short swing PAPER account, fed by public/data/swing.json (written by /workspace/btc/signal.py).
// Paper only. Never a sure thing.

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof x === 'object') : [])
const obj = (v: unknown): Row => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : {})

function dataUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base.endsWith('/') ? base : `${base}/`}data/swing.json`
}

function usd(v: number | null, d = 2): string {
  if (v == null) return '—'
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
}
function px(v: number | null): string {
  if (v == null) return '—'
  const d = v >= 1000 ? 0 : v >= 10 ? 2 : 3
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}
function signed(v: number | null, suffix = ''): string {
  if (v == null) return '—'
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}${suffix}`
}
function tone(v: number | null): string {
  return v == null || v === 0 ? 'text-[#e8f4ff]' : v < 0 ? 'text-[#ff4d6d]' : 'text-[#3dff9a]'
}
function regimeTone(r: string | null): string {
  return r === 'BULLISH' ? 'text-[#3dff9a]' : r === 'BEARISH' ? 'text-[#ff4d6d]' : 'text-[#f0b429]'
}
function sideBadge(side: string | null) {
  const s = (side ?? 'flat').toLowerCase()
  const cls = s === 'long' ? 'bg-[#0f2a1a] text-[#3dff9a]' : s === 'short' ? 'bg-[#2a1416] text-[#ff4d6d]' : 'bg-white/6 text-[#c5d4e4]'
  return <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${cls}`}>{s}</span>
}
function shortT(v: unknown): string {
  const s = str(v)
  if (!s) return '—'
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (!m) return s
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[4]}:${m[5]}`
}

function Curve({ pts }: { pts: { t: string; equity: number }[] }) {
  if (pts.length < 2) {
    return (
      <div className="flex h-[148px] items-center justify-center rounded-xl border border-dashed border-[#3de7ff]/20 text-sm text-[#8aa0b8]">
        Equity curve builds up as the paper account runs
      </div>
    )
  }
  const w = 440
  const h = 148
  const vals = pts.map((p) => p.equity)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const span = hi - lo || 1
  const path = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 8 - ((p.equity - lo) / span) * (h - 16)).toFixed(1)}`)
    .join(' ')
  const area = `${path} L ${w} ${h} L 0 ${h} Z`
  const up = vals[vals.length - 1] >= vals[0]
  const stroke = up ? HUD.emerald : HUD.crimson
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[148px] w-full" preserveAspectRatio="none" aria-label="Paper equity curve">
        <defs>
          <linearGradient id="swing-eq" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#swing-eq)" className="hud-chart-area" />
        <path d={path} fill="none" stroke={stroke} strokeWidth={2.2} pathLength={1} className="hud-chart-line" />
      </svg>
      <div className="flex justify-between px-1 font-mono text-[10px] text-[#8aa0b8] tabular-nums">
        <span>{shortT(pts[0].t)}</span>
        <span>
          low {usd(lo, 0)} · high {usd(hi, 0)}
        </span>
        <span>{shortT(pts[pts.length - 1].t)}</span>
      </div>
    </div>
  )
}

export function SwingScreen() {
  const [d, setD] = useState<Row | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(dataUrl(), { cache: 'no-store' })
        if (!res.ok) throw new Error(`Swing data returned ${res.status}`)
        const j = (await res.json()) as Row
        if (!cancelled) {
          setD(j)
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load the swing data')
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  const coins = obj(d?.coins)
  const positions = rows(d?.positions)
  const closed = rows(d?.closed)
  const summary = obj(d?.summary)
  const setup = obj(d?.setup)
  const curve = rows(d?.equity_curve)
    .map((p) => ({ t: str(p.t) ?? '', equity: num(p.equity) ?? 0 }))
    .filter((p) => p.t)
  const equity = num(d?.equity)
  const start = num(d?.start_equity)
  const cash = num(d?.cash)
  const bt = obj(d?.backtest)
  const sessionLev = rows(bt.session_leverage)
  const lev = sessionLev.length > 0 ? sessionLev : rows(bt.leverage).filter((r) => str(r.exit) === 'owner_tp5R_liq')
  const isSession = str(d?.strategy) === 'session'
  const isTrend = str(d?.strategy) === 'trend'
  const ks = obj(setup.kill_switch)
  const realized = num(summary.realized_pnl_usd) ?? closed.reduce((a, t) => a + (num(t.pnl_usd) ?? 0), 0)
  const closedCount = num(summary.closed_trades) ?? closed.length

  return (
    <div className="space-y-4 px-4 pt-3 pb-6 lg:px-6">
      <div className="hud-enter">
        <p className="hud-kicker">BTC · ETH · SOL {isTrend ? 'trend trades' : isSession ? 'session trades' : 'swing'}</p>
        {isTrend && str(d?.strategy_name) ? <p className="mt-0.5 text-xs font-medium text-[#c5d4e4]">{str(d?.strategy_name)}</p> : null}
        <p className="mt-1 font-mono text-xs text-[#8aa0b8] tabular-nums">
          Paper account · start {usd(start, 0)} · {num(setup.leverage) ?? '—'}x isolated
          {cash != null ? ` · cash ${usd(cash)}` : ''}
          {str(d?.as_of_vienna) ? ` · ${str(d?.as_of_vienna)} Vienna` : ''}
        </p>
      </div>

      <p className="hud-enter rounded-2xl bg-[#2a210c]/90 px-3 py-2 text-xs leading-snug text-[#f0b429] ring-1 ring-[#f0b429]/25" style={{ animationDelay: '40ms' }}>
        {str(d?.disclaimer) ?? 'Paper trading only. Signals, not financial advice.'}
        {str(setup.note) ? ` ${str(setup.note)}` : ''}
      </p>
      {error ? (
        <p role="alert" className="rounded-xl bg-[#2a1416] px-3 py-2 text-xs text-[#ffb4ba]">
          {error}
        </p>
      ) : null}
      {!d && !error ? <p className="text-sm text-[#8aa0b8]">Loading trades…</p> : null}

      {d ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <HudPanel delay={60}>
              <p className="hud-kicker">Realized P&L</p>
              <AnimatedNumber
                value={realized}
                format={(v) => signed(v)}
                className={`mt-1 block font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums lg:text-[30px] ${tone(realized)}`}
              />
              <p className="mt-1 font-mono text-[11px] text-[#8aa0b8]">USD closed</p>
            </HudPanel>
            <HudPanel delay={110}>
              <p className="hud-kicker">Total equity</p>
              <AnimatedNumber
                value={equity}
                format={(v) => usd(v)}
                className={`mt-1 block font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums lg:text-[30px] ${tone(equity != null && start != null ? equity - start : null)}`}
              />
              <p className="mt-1 font-mono text-[11px] text-[#8aa0b8]">from {usd(start, 0)}</p>
            </HudPanel>
            <HudPanel delay={160}>
              <p className="hud-kicker">Open positions</p>
              <p className="mt-1 font-mono text-[26px] leading-none font-semibold tracking-tight text-[#3de7ff] tabular-nums lg:text-[30px]">
                {positions.length}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#8aa0b8]">{positions.length === 0 ? 'Flat' : 'Live marks'}</p>
            </HudPanel>
            <HudPanel delay={210}>
              <p className="hud-kicker">Closed trades</p>
              <p className="mt-1 font-mono text-[26px] leading-none font-semibold tracking-tight text-[#e8f4ff] tabular-nums lg:text-[30px]">
                {closedCount}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#8aa0b8]">
                {num(summary.win_rate) == null ? '—' : `${num(summary.win_rate)!.toFixed(1)}% win rate`}
              </p>
            </HudPanel>
          </div>

          <HudPanel delay={240}>
            <GateGauge equity={equity} />
          </HudPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <HudPanel delay={280} padded={false} className="overflow-hidden">
              <div className="px-3.5 pt-3.5">
                <h2 className="text-[15px] font-semibold">Open positions</h2>
              </div>
              {positions.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-[#8aa0b8]">Flat</p>
              ) : (
                <ul className="mt-2">
                  {positions.map((p, i) => (
                    <li key={`${str(p.coin) ?? i}`} className="hud-row border-t border-white/5 px-3.5 py-2.5 first:border-t-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold">
                          {str(p.coin) ?? '—'} {sideBadge(str(p.side))}
                          <span className="ml-1 font-mono text-[11px] font-medium text-[#c5d4e4]">{num(p.leverage) ?? '—'}x</span>
                        </p>
                        <div className={`text-right font-mono tabular-nums ${tone(num(p.upnl_usd))}`}>
                          <p className="text-sm font-semibold">{signed(num(p.upnl_usd))} USD</p>
                          <p className="text-[11px]">{signed(num(p.upnl_pct_margin), '%')} of margin</p>
                        </div>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-[#8aa0b8] tabular-nums">
                        entry {px(num(p.entry))} · now {px(num(p.mark))} · margin {usd(num(p.margin), 0)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums">
                        <span className="text-[#ff4d6d]">liquidation {px(num(p.liq_price))}</span>
                        {num(p.sl_price) != null ? (
                          <>
                            <span className="text-[#6d8298]"> · </span>
                            <span className="text-[#f0b429]">stop loss {px(num(p.sl_price))}</span>
                          </>
                        ) : null}
                        <span className="text-[#6d8298]"> · </span>
                        <span className="text-[#3dff9a]">take profit {px(num(p.tp_price))}</span>
                      </p>
                      {str(p.sl_level) || str(p.tp_level) ? (
                        <p className="text-[10px] leading-snug text-[#6d8298]">
                          {str(p.sl_level) ? `SL: ${str(p.sl_level)}${p.sl_capped === true ? ' (capped inside liquidation)' : ''}` : ''}
                          {str(p.sl_level) && str(p.tp_level) ? ' · ' : ''}
                          {str(p.tp_level) ? `TP: ${str(p.tp_level)}` : ''}
                          {num(p.rr) != null ? ` · R:R 1:${num(p.rr)}` : ''}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </HudPanel>

            <HudPanel delay={320} padded={false} className="overflow-hidden">
              <div className="px-3.5 pt-3.5">
                <h2 className="text-[15px] font-semibold">Closed trades</h2>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 px-3.5 py-2 sm:grid-cols-4">
                {(
                  [
                    ['Closed', String(closedCount)],
                    ['Win rate', num(summary.win_rate) == null ? '—' : `${num(summary.win_rate)!.toFixed(1)}%`],
                    ['Liquidations', String(num(summary.liquidations) ?? 0)],
                    ['Realized', `${signed(realized)}`],
                  ] as [string, string][]
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="hud-kicker">{label}</dt>
                    <dd className="mt-0.5 font-mono text-xs font-semibold text-[#e8f4ff] tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {closed.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-[#8aa0b8]">No closed trades yet</p>
              ) : (
                <ul className="max-h-[420px] overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:#3de7ff40_transparent]">
                  {closed.map((t, i) => (
                    <li key={i} className="hud-row flex items-start justify-between gap-3 border-t border-white/5 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {str(t.coin) ?? '—'} {sideBadge(str(t.side))}
                          <span className="ml-1 font-mono text-[11px] font-medium text-[#c5d4e4]">{num(t.leverage) ?? '—'}x</span>
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#8aa0b8] tabular-nums">
                          {shortT(t.entry_time_vienna)} → {shortT(t.exit_time_vienna)} · {px(num(t.entry))} → {px(num(t.exit))}
                        </p>
                        <p className="text-[10px] text-[#6d8298]">
                          {str(t.reason) ?? ''}
                          {str(t.strategy) ? ` · ${str(t.strategy)}` : ''}
                        </p>
                      </div>
                      <div className={`shrink-0 text-right font-mono tabular-nums ${tone(num(t.pnl_usd))}`}>
                        <p className="text-sm font-semibold">{signed(num(t.pnl_usd))} $</p>
                        <p className="text-[11px]">
                          {signed(num(t.ret_margin_pct) ?? num(t.ret_acct_pct), '%')}
                          {num(t.ret_margin_pct) != null ? ' of margin' : ''}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </HudPanel>
          </div>

          <HudPanel delay={360}>
            <h2 className="text-[15px] font-semibold">{isTrend ? 'Trend direction' : isSession ? 'Session levels' : 'Regime'}</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {['BTC', 'ETH', 'SOL'].map((c) => {
                const k = obj(coins[c])
                const r = str(k.regime)
                return (
                  <div key={c} className="rounded-xl bg-black/20 px-3 py-2.5 ring-1 ring-[#3de7ff]/12">
                    <p className="text-xs font-semibold tracking-wide">{c}</p>
                    {isTrend ? (
                      <>
                        <p className={`mt-0.5 text-sm font-semibold ${str(k.trend) === 'UP' ? 'text-[#7ee2a8]' : str(k.trend) === 'DOWN' ? 'text-[#ff8a94]' : 'text-[#c5d4e4]'}`}>{str(k.trend) ?? '—'}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#8aa0b8] tabular-nums">{px(num(k.price))}</p>
                        <p className="text-[10px] text-[#6d8298]">{str(k.position) ?? 'flat'}</p>
                      </>
                    ) : isSession ? (
                      <>
                        <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{px(num(k.price))}</p>
                        <p className="mt-0.5 text-[10px] text-[#8aa0b8]">{str(k.ref_session) ?? '—'} session</p>
                        <p className="font-mono text-[10px] text-[#6d8298] tabular-nums">
                          H {px(num(k.ref_high))} · L {px(num(k.ref_low))}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className={`mt-0.5 text-sm font-semibold ${regimeTone(r)}`}>{r ?? '—'}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#8aa0b8] tabular-nums">{px(num(k.price))}</p>
                        <p className="font-mono text-[10px] text-[#6d8298] tabular-nums">
                          {str(k.level_name) ?? 'MA'} {px(num(k.level))} · {signed(num(k.dist_pct), '%')}
                        </p>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[#6d8298]">{str(d.rule) ?? ''}</p>
            {isTrend && str(ks.status) ? <p className="mt-1 text-[11px] text-[#f0b429]">Kill switch: {str(ks.status)}</p> : null}
          </HudPanel>

          <HudPanel delay={400}>
            <h2 className="text-[15px] font-semibold">Equity curve</h2>
            <div className="mt-2">
              <Curve pts={curve} />
            </div>
          </HudPanel>

          {lev.length > 0 ? (
            <HudPanel delay={440} padded={false} className="overflow-hidden">
              <div className="px-3.5 pt-3.5">
                <h2 className="text-[15px] font-semibold">Backtest by leverage (held-out {str(bt.held_out) ?? ''})</h2>
                {str(bt.generated_vienna) ? <p className="mt-0.5 font-mono text-[10px] text-[#6d8298]">updated {str(bt.generated_vienna)} Vienna</p> : null}
              </div>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full font-mono text-[11px] tabular-nums">
                  <thead className="text-[#8aa0b8]">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-semibold">Lev</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Return</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Max DD</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Liq.</th>
                      {sessionLev.length > 0 ? <th className="px-2 py-1.5 text-right font-semibold">Win</th> : null}
                      {sessionLev.length > 0 ? <th className="px-3 py-1.5 text-right font-semibold">{isTrend ? 'Trades/mo' : 'Trades/day'}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {lev.map((r, i) => (
                      <tr key={i} className="hud-row border-t border-white/5">
                        <td className="px-3 py-1.5">{num(r.lev)}x</td>
                        <td className={`px-2 py-1.5 text-right ${tone(num(r.ret_pct) ?? num(r.oos_ret_pct))}`}>{signed(num(r.ret_pct) ?? num(r.oos_ret_pct), '%')}</td>
                        <td className="px-2 py-1.5 text-right">{signed(num(r.max_dd_pct) ?? num(r.oos_max_dd_pct), '%')}</td>
                        <td className="px-2 py-1.5 text-right">{num(r.liqs) ?? num(r.oos_liqs) ?? '—'}</td>
                        {sessionLev.length > 0 ? <td className="px-2 py-1.5 text-right">{num(r.win_rate) == null ? '—' : `${num(r.win_rate)}%`}</td> : null}
                        {sessionLev.length > 0 ? <td className="px-3 py-1.5 text-right">{num(r.trades_per_day) ?? num(r.trades_per_month) ?? '—'}</td> : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-3.5 py-2.5 text-[11px] leading-snug text-[#6d8298]">
                {str(bt.note) ?? 'BTC+ETH+SOL portfolio, 10% margin per position.'} Past results do not guarantee future results.
              </p>
            </HudPanel>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
