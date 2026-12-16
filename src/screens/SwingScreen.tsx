import { useEffect, useState } from 'react'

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
  return v == null || v === 0 ? 'text-[#f3f6f3]' : v < 0 ? 'text-[#ff5c6a]' : 'text-[#3dff7a]'
}
function regimeTone(r: string | null): string {
  return r === 'BULLISH' ? 'text-[#3dff7a]' : r === 'BEARISH' ? 'text-[#ff5c6a]' : 'text-[#e7c27a]'
}
function sideBadge(side: string | null) {
  const s = (side ?? 'flat').toLowerCase()
  const cls = s === 'long' ? 'bg-[#0f2a1a] text-[#3dff7a]' : s === 'short' ? 'bg-[#2a1416] text-[#ff5c6a]' : 'bg-white/6 text-[#c5cdc6]'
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
      <div className="flex h-[132px] items-center justify-center rounded-2xl border border-dashed border-white/10 text-sm text-[#8e9890]">
        Equity curve builds up as the paper account runs
      </div>
    )
  }
  const w = 440
  const h = 132
  const vals = pts.map((p) => p.equity)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const span = hi - lo || 1
  const path = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 8 - ((p.equity - lo) / span) * (h - 16)).toFixed(1)}`)
    .join(' ')
  const up = vals[vals.length - 1] >= vals[0]
  return (
    <div className="rounded-2xl bg-[#141716] px-2 py-2 ring-1 ring-white/6">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[132px] w-full" preserveAspectRatio="none" aria-label="Paper equity curve">
        <path d={path} fill="none" stroke={up ? '#3dff7a' : '#ff5c6a'} strokeWidth={2} />
      </svg>
      <div className="flex justify-between px-1 text-[10px] text-[#8e9890]">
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
  const bt = obj(d?.backtest)
  const sessionLev = rows(bt.session_leverage)
  const lev = sessionLev.length > 0 ? sessionLev : rows(bt.leverage).filter((r) => str(r.exit) === 'owner_tp5R_liq')
  const isSession = str(d?.strategy) === 'session'
  const isTrend = str(d?.strategy) === 'trend'
  const ks = obj(setup.kill_switch)
  const realized = num(summary.realized_pnl_usd) ?? closed.reduce((a, t) => a + (num(t.pnl_usd) ?? 0), 0)

  return (
    <div className="space-y-6 px-4 pt-2 pb-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8e9890] uppercase">BTC · ETH · SOL {isTrend ? 'trend trades' : isSession ? 'session trades' : 'swing'}</p>
        {isTrend && str(d?.strategy_name) ? <p className="mt-0.5 text-xs font-medium text-[#c5cdc6]">{str(d?.strategy_name)}</p> : null}
        <p className={`mt-1 text-3xl font-semibold tabular-nums ${tone(equity != null && start != null ? equity - start : null)}`}>{usd(equity)}</p>
        <p className="mt-1 text-xs text-[#8e9890]">
          Paper account · start {usd(start, 0)} · {num(setup.leverage) ?? '—'}x isolated
          {str(d?.as_of_vienna) ? ` · ${str(d?.as_of_vienna)} Vienna` : ''}
        </p>
      </div>
      <p className="rounded-2xl bg-[#221c10] px-3 py-2 text-xs leading-snug text-[#e7c27a]">
        {str(d?.disclaimer) ?? 'Paper trading only. Signals, not financial advice.'}
        {str(setup.note) ? ` ${str(setup.note)}` : ''}
      </p>
      {error ? (
        <p role="alert" className="rounded-xl bg-[#2a1416] px-3 py-2 text-xs text-[#ffb4ba]">
          {error}
        </p>
      ) : null}
      {!d && !error ? <p className="text-sm text-[#8e9890]">Loading trades…</p> : null}

      {d ? (
        <>
          <section>
            <h2 className="text-[15px] font-semibold">{isTrend ? 'Trend direction' : isSession ? 'Session levels' : 'Regime'}</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {['BTC', 'ETH', 'SOL'].map((c) => {
                const k = obj(coins[c])
                const r = str(k.regime)
                return (
                  <div key={c} className="rounded-2xl bg-[#141716] px-3 py-2.5 ring-1 ring-white/6">
                    <p className="text-xs font-semibold">{c}</p>
                    {isTrend ? (
                      <>
                        <p className={`mt-0.5 text-sm font-semibold ${str(k.trend) === 'UP' ? 'text-[#7ee2a8]' : str(k.trend) === 'DOWN' ? 'text-[#ff8a94]' : 'text-[#c5cdc6]'}`}>{str(k.trend) ?? '—'}</p>
                        <p className="mt-0.5 text-[11px] text-[#8e9890] tabular-nums">{px(num(k.price))}</p>
                        <p className="text-[10px] text-[#6f7872]">{str(k.position) ?? 'flat'}</p>
                      </>
                    ) : isSession ? (
                      <>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums">{px(num(k.price))}</p>
                        <p className="mt-0.5 text-[10px] text-[#8e9890]">{str(k.ref_session) ?? '—'} session</p>
                        <p className="text-[10px] text-[#6f7872] tabular-nums">
                          H {px(num(k.ref_high))} · L {px(num(k.ref_low))}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className={`mt-0.5 text-sm font-semibold ${regimeTone(r)}`}>{r ?? '—'}</p>
                        <p className="mt-0.5 text-[11px] text-[#8e9890] tabular-nums">{px(num(k.price))}</p>
                        <p className="text-[10px] text-[#6f7872] tabular-nums">
                          {str(k.level_name) ?? 'MA'} {px(num(k.level))} · {signed(num(k.dist_pct), '%')}
                        </p>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[#6f7872]">{str(d.rule) ?? ''}</p>
            {isTrend && str(ks.status) ? <p className="mt-1 text-[11px] text-[#8e9890]">Kill switch: {str(ks.status)}</p> : null}
          </section>

          <section>
            <h2 className="text-[15px] font-semibold">Open positions</h2>
            <div className="mt-2 overflow-hidden rounded-2xl bg-[#141716] ring-1 ring-white/6">
              {positions.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-[#8e9890]">Flat</p>
              ) : (
                <ul>
                  {positions.map((p, i) => (
                    <li key={`${str(p.coin) ?? i}`} className="border-t border-white/5 px-3 py-2.5 first:border-t-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold">
                          {str(p.coin) ?? '—'} {sideBadge(str(p.side))}
                          <span className="ml-1 text-[11px] font-medium text-[#c5cdc6]">{num(p.leverage) ?? '—'}x</span>
                        </p>
                        <div className={`text-right tabular-nums ${tone(num(p.upnl_usd))}`}>
                          <p className="text-sm font-semibold">{signed(num(p.upnl_usd))} USD</p>
                          <p className="text-[11px]">{signed(num(p.upnl_pct_margin), '%')} of margin</p>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-[#8e9890] tabular-nums">
                        entry {px(num(p.entry))} · now {px(num(p.mark))} · margin {usd(num(p.margin), 0)}
                      </p>
                      <p className="text-[11px] tabular-nums">
                        <span className="text-[#ff5c6a]">liquidation {px(num(p.liq_price))}</span>
                        {num(p.sl_price) != null ? (
                          <>
                            <span className="text-[#6f7872]"> · </span>
                            <span className="text-[#ff9f43]">stop loss {px(num(p.sl_price))}</span>
                          </>
                        ) : null}
                        <span className="text-[#6f7872]"> · </span>
                        <span className="text-[#3dff7a]">take profit {px(num(p.tp_price))}</span>
                      </p>
                      {str(p.sl_level) || str(p.tp_level) ? (
                        <p className="text-[10px] leading-snug text-[#6f7872]">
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
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold">Equity curve</h2>
            <div className="mt-2">
              <Curve pts={curve} />
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold">Closed trades</h2>
            <dl className="mt-2 grid grid-cols-4 gap-x-2 rounded-2xl bg-[#141716] px-3 py-2.5 ring-1 ring-white/6">
              {(
                [
                  ['Closed', String(num(summary.closed_trades) ?? 0)],
                  ['Win rate', num(summary.win_rate) == null ? '—' : `${num(summary.win_rate)!.toFixed(1)}%`],
                  ['Liquidations', String(num(summary.liquidations) ?? 0)],
                  ['Realized', `${signed(realized)}`],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] font-semibold tracking-wide text-[#8e9890] uppercase">{label}</dt>
                  <dd className="mt-0.5 text-xs font-semibold tabular-nums text-[#f3f6f3]">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-2 overflow-hidden rounded-2xl bg-[#141716] ring-1 ring-white/6">
              {closed.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-[#8e9890]">No closed trades yet</p>
              ) : (
                <ul>
                  {closed.map((t, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 border-t border-white/5 px-3 py-2.5 first:border-t-0">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {str(t.coin) ?? '—'} {sideBadge(str(t.side))}
                          <span className="ml-1 text-[11px] font-medium text-[#c5cdc6]">{num(t.leverage) ?? '—'}x</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#8e9890] tabular-nums">
                          {shortT(t.entry_time_vienna)} → {shortT(t.exit_time_vienna)} · {px(num(t.entry))} → {px(num(t.exit))}
                        </p>
                        <p className="text-[10px] text-[#6f7872]">
                          {str(t.reason) ?? ''}
                          {str(t.strategy) ? ` · ${str(t.strategy)}` : ''}
                        </p>
                      </div>
                      <div className={`shrink-0 text-right tabular-nums ${tone(num(t.pnl_usd))}`}>
                        <p className="text-sm font-semibold">{signed(num(t.pnl_usd))} $</p>
                        <p className="text-[11px]">{signed(num(t.ret_margin_pct) ?? num(t.ret_acct_pct), '%')}{num(t.ret_margin_pct) != null ? ' of margin' : ''}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {lev.length > 0 ? (
            <section>
              <h2 className="text-[15px] font-semibold">Backtest by leverage (held-out {str(bt.held_out) ?? ''})</h2>
              {str(bt.generated_vienna) ? <p className="mt-0.5 text-[10px] text-[#6f7872]">updated {str(bt.generated_vienna)} Vienna</p> : null}
              <div className="mt-2 overflow-hidden rounded-2xl bg-[#141716] ring-1 ring-white/6">
                <table className="w-full text-[11px] tabular-nums">
                  <thead className="text-[#8e9890]">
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
                      <tr key={i} className="border-t border-white/5">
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
              <p className="mt-2 text-[11px] leading-snug text-[#6f7872]">
                {str(bt.note) ?? "BTC+ETH+SOL portfolio, 10% margin per position."} Past results do not guarantee future results.
              </p>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
