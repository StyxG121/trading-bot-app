// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: light-gray; icon-glyph: magic;
// Trading Bot — Scriptable home screen widget
// Large (or medium) widget: 24h trades + open positions, dark, green/red P/L.
// Readable in iOS 18+ Tinted mode: trade rows use a thin border, not a filled
// background (fills become solid tint bars and hide the text). Re-copy this
// script into Scriptable after an update; the widget does not auto-refresh it.
//
// Install (iPhone):
// 1. Install the free “Scriptable” app from the App Store.
// 2. Open https://styxg121.github.io/trading-bot-app/widget/TradingBotWidget.js
//    in Safari, copy the whole script, then in Scriptable tap + and paste.
//    Name the script “Trading Bot”.
// 3. Long-press the Home Screen → + → search “Scriptable” → add a Large widget.
// 4. Long-press the widget → Edit Widget → Script: “Trading Bot”.
//    Tapping the widget opens the phone app.
// 5. Run the script once in Scriptable (Play). That writes a local cache
//    the home screen widget can use if LTE is slow.
//
// iOS widgets cannot scroll. Extra trades show as “+N more”.
//
// v2.1 (26 Nov 2026) fixes:
// - 24h P/L now comes from the equity curve + bankroll, so it stays right when
//   closed_trades is capped (it was showing −0.21 SOL while the real 24h was green).
// - Win rate is per position (TP0 partial + runner = one trade), with sample size.
// - Open positions are always listed first (they were being pushed off the widget).
// - "STALE" / "cached" warning when the snapshot is old or the fetch failed.
// - Cache-busting fetch (GitHub Pages CDN caches widget.json for ~10 min).
// - All-time P/L vs start bankroll on the top row; "helpers OFF" warning.
// - Card widths shrink on narrow phones (mini/SE) instead of clipping.
// - Optional: reads paper.stats_24h if the bot exports it (preferred source).
// Note for node tests: the top-level `await` below means require() fails;
// load the file through vm (strip the last block) as before.

const APP_URL = "https://styxg121.github.io/trading-bot-app/"
const SNAPSHOT_URL = APP_URL + "data/widget.json"
const CACHE_NAME = "trading-bot-widget.json"
const REQUEST_TIMEOUT_S = 12
const REFRESH_MINUTES = 15
const STALE_MINUTES = 45
const DAY_MS = 24 * 60 * 60 * 1000
const TZ = "Europe/Vienna"

const BG = "#050605"
const TEXT = "#f3f6f3"
const MUTED = "#8e9890"
const DIM = "#6f7872"
const GREEN = "#3dff7a"
const RED = "#ff5c6a"
const BORDER = "#8e9890"
const BORDER_ALPHA = 0.4

const MAX_ROWS = { small: 0, medium: 3, large: 6, extraLarge: 8 }

// Measured stack for a large widget. Target <= 340pt so the header and
// footer stay visible on a ~354pt iPhone Pro large widget.
const LAYOUT = {
  paddingTop: 8,
  paddingBottom: 8,
  paddingX: 12,
  widgetSpacing: 3,
  headerBankroll: 18,
  headerNet: 15,
  headerMeta: 11,
  headerSpacing: 1,
  listGap: 0,
  cardHeight: 32,
  cardSpacing: 3,
  moreHeight: 11,
  footer: 10,
  sections: 2,
}

function estimateHeight(model) {
  const rows = model && model.trades ? model.trades.length : 0
  const more = model && model.hidden > 0 ? LAYOUT.moreHeight : 0
  const header = LAYOUT.headerBankroll + LAYOUT.headerSpacing + LAYOUT.headerNet + LAYOUT.headerSpacing + LAYOUT.headerMeta
  const list = rows * LAYOUT.cardHeight + Math.max(0, rows - 1) * LAYOUT.cardSpacing + more
  const gaps = LAYOUT.widgetSpacing * LAYOUT.sections
  return LAYOUT.paddingTop + LAYOUT.paddingBottom + header + LAYOUT.listGap + list + gaps + LAYOUT.footer
}

// --- pure helpers (also used by the node test) ---

function pad(value) {
  return String(value).padStart(2, "0")
}

function lastSunday(year, monthIndex) {
  const date = new Date(Date.UTC(year, monthIndex + 1, 0))
  date.setUTCDate(date.getUTCDate() - date.getUTCDay())
  return date.getUTCDate()
}

function viennaOffset(year, month, day, hour) {
  // EU DST: last Sunday of March 01:00 UTC to last Sunday of October 01:00 UTC.
  const start = Date.UTC(year, 2, lastSunday(year, 2), 1, 0, 0)
  const end = Date.UTC(year, 9, lastSunday(year, 9), 1, 0, 0)
  const utcGuess = Date.UTC(year, month, day, hour - 1, 0, 0)
  const inDst = utcGuess >= start && utcGuess < end
  return inDst ? "+02:00" : "+01:00"
}

function parseViennaLabel(label) {
  if (!label || typeof label !== "string") return null
  const match = label.trim().match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4}),\s+(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }
  const month = months[match[2].slice(0, 3).toLowerCase()]
  if (month == null) return null
  const year = Number(match[3])
  const day = Number(match[1])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const iso = year + "-" + pad(month + 1) + "-" + pad(day) + "T" + pad(hour) + ":" + pad(minute) + ":00" + viennaOffset(year, month, day, hour)
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

function parseTime(value) {
  if (value == null) return null
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string") {
    // Vienna labels first: Date.parse treats "22 Nov 2026, 21:09" as UTC in some engines.
    const vienna = parseViennaLabel(value)
    if (vienna != null) return vienna
    const fromIso = Date.parse(value)
    if (Number.isFinite(fromIso)) return fromIso
  }
  return null
}

function formatViennaClock(ms) {
  const date = new Date(ms)
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date)
  } catch (err) {
    // DST-aware fallback (the old one was always UTC+1, wrong in summer).
    const shifted = new Date(ms + viennaOffsetMs(ms))
    return pad(shifted.getUTCHours()) + ":" + pad(shifted.getUTCMinutes())
  }
}

function viennaOffsetMs(ms) {
  const year = new Date(ms).getUTCFullYear()
  const start = Date.UTC(year, 2, lastSunday(year, 2), 1, 0, 0)
  const end = Date.UTC(year, 9, lastSunday(year, 9), 1, 0, 0)
  return (ms >= start && ms < end ? 2 : 1) * 60 * 60 * 1000
}

function formatViennaDay(ms) {
  const shifted = new Date(ms + viennaOffsetMs(ms))
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  return shifted.getUTCDate() + " " + months[shifted.getUTCMonth()]
}

function sameViennaDay(a, b) {
  return formatViennaDay(a) === formatViennaDay(b)
}

function formatSol(value, digits) {
  if (value == null || !Number.isFinite(value)) return "—"
  const places = digits == null ? 3 : digits
  const body = Math.abs(value).toFixed(places)
  return (value < 0 ? "−" : "") + body
}

function formatSignedSol(value, digits) {
  if (value == null || !Number.isFinite(value)) return "—"
  const body = formatSol(value, digits)
  if (value > 0) return "+" + body
  return body
}

function formatPct(value) {
  if (value == null || !Number.isFinite(value)) return "—"
  const body = Math.abs(value).toFixed(1)
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return sign + body + "%"
}

function directionMark(value) {
  // Tinted mode drops text color, so ▲/▼ plus +/− keep direction readable.
  if (value == null || !Number.isFinite(value) || value === 0) return ""
  return value > 0 ? "▲ " : "▼ "
}

function formatPnl(sol, pct) {
  const value = sol != null && Number.isFinite(sol) ? sol : pct
  const mark = directionMark(value)
  if (sol != null && Number.isFinite(sol)) return mark + formatSignedSol(sol) + "  " + formatPct(pct)
  return mark + formatPct(pct)
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value)
}

function num(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "string" && value.trim() !== "" && value !== "—") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function paperOf(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return {}
  return snapshot.paper && typeof snapshot.paper === "object" ? snapshot.paper : {}
}

function openPnl(position) {
  const size = num(position.size_sol_remaining) ?? num(position.size_sol_original) ?? num(position.size_sol)
  // Closed trades are net of costs; prefer a net figure for open ones too if the
  // bot exports it, otherwise fall back to gross (overstates open P/L a bit).
  let pct = num(position.last_net_pct) ?? num(position.last_gross_pct)
  if (pct == null) {
    const last = num(position.last_price_usd) ?? num(position.last_price)
    const entry = num(position.entry_price_usd) ?? num(position.entry_price)
    if (last != null && entry != null && entry !== 0) pct = ((last - entry) / entry) * 100
  }
  const sol = size != null && pct != null ? (size * pct) / 100 : null
  return { pct: pct, sol: sol, size: size }
}

function closedRows(paper) {
  const list = Array.isArray(paper.closed_trades) ? paper.closed_trades : []
  return list.map(function (row, index) {
    const token = row && row.token != null ? String(row.token) : ""
    const exitAt = parseTime(row && (row.exit_iso || row.exit_vienna || row.exit_at))
    return {
      id: "c-" + token + "-" + (exitAt || index),
      token: token || "—",
      status: "closed",
      at: exitAt,
      timeLabel: row && row.exit_vienna ? String(row.exit_vienna) : null,
      exitCode: row && row.exit_code ? String(row.exit_code) : "exit",
      rulesVersion: row && row.rules_version ? String(row.rules_version) : null,
      kind: row && row.kind === "partial" ? "partial" : "full",
      pct: num(row && row.net_pct),
      sol: num(row && row.net_sol),
    }
  }).filter(function (row) { return row.token && row.token !== "—" })
}

function openRows(paper) {
  const list = Array.isArray(paper.open) ? paper.open : []
  return list.map(function (row, index) {
    const token = row && row.token != null ? String(row.token) : ""
    const pnl = openPnl(row || {})
    const at = parseTime(row && (row.entry_ts || row.entry_vienna || row.entry_at))
    return {
      id: "o-" + token + "-" + (at || index),
      token: token || "—",
      status: "open",
      at: at,
      timeLabel: null,
      exitCode: "open",
      rulesVersion: row && row.rules_version ? String(row.rules_version) : null,
      kind: "open",
      pct: pnl.pct,
      sol: pnl.sol,
    }
  }).filter(function (row) { return row.token && row.token !== "—" })
}

function inLast24h(at, nowMs) {
  if (at == null) return false
  return at <= nowMs && at >= nowMs - 24 * 60 * 60 * 1000
}

function sortNewest(a, b) {
  return (b.at || 0) - (a.at || 0)
}

function packVisible(trades, limit) {
  // Open positions are live risk, so they always come first. The old version
  // swapped every visible open row out for an older close, so with >limit
  // closes the open positions vanished from the widget entirely.
  // If there are closes, keep at least one slot for the newest close (limit >= 3).
  const opens = trades.filter(function (t) { return t.status === "open" }).sort(sortNewest)
  const closes = trades.filter(function (t) { return t.status !== "open" }).sort(sortNewest)
  if (limit <= 0) return { visible: [], hidden: trades.length }
  const reserve = closes.length && limit >= 3 ? 1 : 0
  const openSlots = Math.min(opens.length, limit - reserve)
  const visible = opens.slice(0, openSlots).concat(closes.slice(0, limit - openSlots))
  visible.sort(sortNewest)
  return { visible: visible, hidden: trades.length - visible.length }
}

function equityPoints(paper) {
  const list = Array.isArray(paper.equity) ? paper.equity : []
  return list.map(function (pt) {
    return { t: parseTime(pt && pt.t), value: num(pt && pt.value), kind: pt && pt.kind ? String(pt.kind) : "" }
  }).filter(function (pt) { return pt.t != null && pt.value != null && pt.kind !== "now" })
    .sort(function (a, b) { return a.t - b.t })
}

// Realized P/L over the last 24h from the equity curve: bankroll now minus the
// last equity point before the window. Works even when closed_trades is capped.
function realizedFromEquity(paper, now, bankroll) {
  const pts = equityPoints(paper)
  if (!pts.length) return null
  const windowStart = now - DAY_MS
  let base = null
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].t < windowStart) base = pts[i]
    else break
  }
  if (!base) return null
  const latest = bankroll != null ? bankroll : pts[pts.length - 1].value
  const closes = pts.filter(function (pt) { return pt.kind === "close" && inLast24h(pt.t, now) }).length
  return { realized: latest - base.value, base: base.value, closes: closes }
}

// Group legs into positions: a TP0 partial plus the later full exit of the same
// token is ONE trade. Counting legs made a +3% runner after TP0 look like 2 wins.
function positionsFrom(closed) {
  const asc = closed.slice().sort(function (a, b) { return (a.at || 0) - (b.at || 0) })
  const pending = {}
  const done = []
  for (let i = 0; i < asc.length; i++) {
    const leg = asc[i]
    const legs = pending[leg.token] || []
    legs.push(leg)
    if (leg.kind === "partial") { pending[leg.token] = legs; continue }
    delete pending[leg.token]
    const sol = legs.reduce(function (s, l) { return s + (l.sol || 0) }, 0)
    const anySol = legs.some(function (l) { return l.sol != null })
    const pct = legs.reduce(function (s, l) { return s + (l.pct || 0) }, 0)
    done.push({ token: leg.token, at: leg.at, result: anySol ? sol : pct, legs: legs.length })
  }
  return done
}

function stats24hFromServer(paper) {
  const s = paper && paper.stats_24h
  if (!s || typeof s !== "object") return null
  return {
    realized: num(s.realized_sol),
    closes: num(s.closes),
    wins: num(s.wins),
    losses: num(s.losses),
    base: num(s.equity_24h_ago_sol),
  }
}

function maxRowsFor(family) {
  if (family && Object.prototype.hasOwnProperty.call(MAX_ROWS, family)) return MAX_ROWS[family]
  return MAX_ROWS.large
}

function snapshotUpdatedMs(snapshot) {
  return parseTime(snapshot && (snapshot.as_of_iso || snapshot.as_of_vienna))
}

function buildModel(snapshot, nowMs, family) {
  const now = isFiniteNumber(nowMs) ? nowMs : Date.now()
  const size = family || "large"
  const paper = paperOf(snapshot)
  const bankroll = num(paper.bankroll_sol)
  const start = num(paper.start_bankroll_sol)
  const allClosed = closedRows(paper)
  const opens = openRows(paper)
  const closed24h = allClosed.filter(function (row) { return inLast24h(row.at, now) })
  // All live positions, plus closes from the last 24 hours, newest first.
  const trades = opens.concat(closed24h).sort(sortNewest)
  const listRealized = closed24h.reduce(function (sum, row) { return sum + (row.sol || 0) }, 0)
  const unrealized = opens.reduce(function (sum, row) { return sum + (row.sol || 0) }, 0)

  // Source of truth for 24h realized P/L: bot stats > equity curve > trade list.
  const server = stats24hFromServer(paper)
  const fromEquity = realizedFromEquity(paper, now, bankroll)
  let realized = listRealized
  let closedCount = closed24h.length
  let base = null
  let source = "list"
  if (server && server.realized != null) {
    realized = server.realized
    closedCount = server.closes != null ? server.closes : closedCount
    base = server.base
    source = "bot"
  } else if (fromEquity) {
    realized = fromEquity.realized
    closedCount = Math.max(fromEquity.closes, closedCount)
    base = fromEquity.base
    source = "equity"
  }
  // closed_trades is capped by the bot; flag when it doesn't cover the window.
  const listTruncated = closedCount > closed24h.length
  const net24h = (closedCount || opens.length) ? realized + unrealized : null

  // Win rate per position, from whatever part of the window the list covers.
  const positions = positionsFrom(allClosed).filter(function (p) { return inLast24h(p.at, now) })
  let wins = positions.filter(function (p) { return p.result > 0 }).length
  let losses = positions.filter(function (p) { return p.result < 0 }).length
  if (server && server.wins != null && server.losses != null) {
    wins = server.wins
    losses = server.losses
  }
  const rated = wins + losses
  const winRate = rated ? (wins / rated) * 100 : null

  const denom = base || start || bankroll
  const netPct = net24h != null && denom ? (net24h / denom) * 100 : null
  const equityNow = bankroll != null ? bankroll + unrealized : null
  const totalPct = equityNow != null && start ? ((equityNow - start) / start) * 100 : null

  const packed = packVisible(trades, maxRowsFor(size))
  const visible = packed.visible
  const hidden = packed.hidden
  const updatedAt = snapshotUpdatedMs(snapshot) || now
  const ageMin = Math.max(0, (now - updatedAt) / 60000)
  const helpers = snapshot && typeof snapshot.helpers_status === "string" ? snapshot.helpers_status : null
  return {
    ok: !!(snapshot && (paper.bankroll_sol != null || trades.length || paper.closed_trades)),
    family: size,
    bankroll: bankroll,
    equityNow: equityNow,
    totalPct: totalPct,
    net24h: net24h,
    netPct: netPct,
    realized24h: realized,
    unrealized: unrealized,
    statsSource: source,
    listTruncated: listTruncated,
    tradeCount: trades.length,
    closedCount: closedCount,
    closes24h: closedCount,
    openCount: opens.length,
    winRate: winRate,
    winSample: rated,
    trades: visible,
    hidden: hidden,
    empty: trades.length === 0,
    updatedAt: updatedAt,
    ageMin: ageMin,
    stale: ageMin > STALE_MINUTES,
    fromCache: !!(snapshot && snapshot.__fromCache),
    helpersOff: !!(helpers && /off/i.test(helpers)),
    error: null,
  }
}

function tone(value) {
  if (value == null || !Number.isFinite(value) || value === 0) return TEXT
  return value > 0 ? GREEN : RED
}

function subline(trade) {
  const clock = trade.at != null ? formatViennaClock(trade.at) : null
  if (trade.status === "open") return (clock ? clock + " · " : "") + "open"
  const bits = []
  if (clock) bits.push(clock)
  if (trade.exitCode && trade.exitCode !== "exit") bits.push(trade.exitCode)
  // TP0 sells a third (e.g. CBUCKS 0.5 → 0.335 SOL left), TP1 sells half.
  if (trade.kind === "partial") bits.push(trade.exitCode === "TP0" ? "1/3" : trade.exitCode === "TP1" ? "half" : "partial")
  if (trade.rulesVersion) bits.push(trade.rulesVersion)
  return bits.join(" · ") || "closed"
}

// --- Scriptable I/O (mocked in the node test) ---

function cacheFileManager() {
  // Shared between the Scriptable app and home screen widgets.
  return FileManager.local()
}

function cachePath() {
  const fm = cacheFileManager()
  return fm.joinPath(fm.documentsDirectory(), CACHE_NAME)
}

function errorMessage(err) {
  if (err == null) return "Could not load"
  const msg = err && err.message ? String(err.message) : String(err)
  return msg.length > 80 ? msg.slice(0, 77) + "…" : msg
}

function writeCache(snapshot) {
  try {
    cacheFileManager().writeString(cachePath(), JSON.stringify(snapshot))
  } catch (err) {}
}

function readCache() {
  try {
    const fm = cacheFileManager()
    const path = cachePath()
    if (!fm.fileExists(path)) return null
    const cached = JSON.parse(fm.readString(path))
    return cached && typeof cached === "object" ? cached : null
  } catch (err) {
    return null
  }
}

async function fetchSnapshot() {
  // Cache-buster: GitHub Pages serves widget.json with a ~10 min CDN cache.
  const request = new Request(SNAPSHOT_URL + "?t=" + Math.floor(Date.now() / 60000))
  request.timeoutInterval = REQUEST_TIMEOUT_S
  request.headers = { "Cache-Control": "no-cache" }
  const body = await request.loadString()
  let json
  try {
    json = JSON.parse(body)
  } catch (err) {
    throw new Error("Bad widget.json")
  }
  if (!json || typeof json !== "object") throw new Error("Bad widget.json")
  writeCache(json)
  return json
}

async function loadSnapshot() {
  // 12s on LTE, then the local cache written by an in-app preview.
  try {
    return await fetchSnapshot()
  } catch (err) {
    const cached = readCache()
    if (cached) {
      // Tell the UI this is old data so it can say "cached" instead of looking live.
      cached.__fromCache = true
      return cached
    }
    throw err
  }
}

function color(hex, alpha) {
  if (alpha == null) return new Color(hex)
  return new Color(hex, alpha)
}

function addLabel(parent, text, size, weight, hex, options) {
  const line = parent.addText(String(text))
  if (weight === "bold") line.font = Font.boldSystemFont(size)
  else if (weight === "semibold") line.font = Font.semiboldSystemFont(size)
  else line.font = Font.systemFont(size)
  line.textColor = color(hex)
  line.lineLimit = 1
  line.minimumScaleFactor = (options && options.minScale) != null ? options.minScale : 0.7
  if (options && options.right) line.rightAlignText()
  if (options && options.center) line.centerAlignText()
  return line
}

// One text node in a fixed-width box so Scriptable cannot draw a wrapped
// overflow copy on top of the scaled line (the iOS 18 overprint bug).
function addFittedText(parent, text, width, height, size, weight, hex, options) {
  const box = parent.addStack()
  box.layoutHorizontally()
  box.centerAlignContent()
  box.size = new Size(width, height)
  const right = options && options.right
  if (right) box.addSpacer()
  const line = addLabel(box, text, size, weight, hex, { minScale: 0.7, right: right })
  if (!right) {
    line.leftAlignText()
    box.addSpacer()
  }
  return line
}

// Approximate medium/large widget width in points from the screen width, so
// fixed-size boxes don't clip on a mini/SE (old code assumed ~338pt).
function widgetWidth() {
  try {
    const w = Device.screenSize().width
    const narrow = Math.min(w, Device.screenSize().height)
    if (narrow <= 375) return 321
    if (narrow <= 402) return 338
    return 360
  } catch (err) {
    return 338
  }
}

function innerWidth() {
  return widgetWidth() - 2 * LAYOUT.paddingX
}

// 1.0 on the ~338pt widget the layout was designed on (and when Device is
// unavailable); < 1 only on narrower phones (mini/SE) so boxes don't clip.
function widthScale() {
  return Math.min(1, (widgetWidth() - 2 * LAYOUT.paddingX - 25) / 289)
}

function px(value) {
  return Math.round(value * widthScale())
}

function renderWidget(model) {
  const widget = new ListWidget()
  widget.backgroundColor = color(BG)
  widget.url = APP_URL
  widget.setPadding(LAYOUT.paddingTop, LAYOUT.paddingX, LAYOUT.paddingBottom, LAYOUT.paddingX)
  widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000)
  widget.spacing = LAYOUT.widgetSpacing

  if (model.error && !model.ok) {
    addLabel(widget, "Trading Bot", 12, "semibold", TEXT)
    addLabel(widget, String(model.error), 11, "regular", RED)
    addLabel(widget, "updated " + formatViennaClock(Date.now()), 9, "regular", DIM)
    return widget
  }

  const header = widget.addStack()
  header.layoutVertically()
  header.spacing = LAYOUT.headerSpacing

  const bankrollRow = header.addStack()
  bankrollRow.layoutHorizontally()
  bankrollRow.bottomAlignContent()
  const inner = innerWidth()
  const leftW = px(200)
  addFittedText(bankrollRow, formatSol(model.bankroll, 3) + " SOL", leftW, LAYOUT.headerBankroll, 16, "bold", TEXT)
  bankrollRow.addSpacer()
  if (model.totalPct != null) {
    // All-time vs start bankroll: the number that matters most for a paper test.
    addFittedText(bankrollRow, directionMark(model.totalPct) + formatPct(model.totalPct) + " total", inner - leftW, LAYOUT.headerBankroll, 10, "semibold", tone(model.totalPct), { right: true })
  }

  const netValue = model.net24h != null ? model.net24h : model.netPct
  const netColor = tone(netValue)
  const netRow = header.addStack()
  netRow.layoutHorizontally()
  const netText = directionMark(netValue) + formatSignedSol(model.net24h, 3) + " SOL  " + formatPct(model.netPct) + "  24h"
  addFittedText(netRow, netText, px(300), LAYOUT.headerNet, 12, "semibold", netColor)

  const meta = []
  meta.push((model.closedCount || 0) + (model.closedCount === 1 ? " close" : " closes") + " 24h")
  if (model.winRate != null) meta.push(formatPct(model.winRate).replace("+", "") + " win (" + model.winSample + ")")
  meta.push((model.openCount || 0) + " open")
  if (model.helpersOff) meta.push("helpers OFF")
  const metaWarn = model.helpersOff
  addLabel(header, meta.join("  ·  "), 9, "regular", metaWarn ? RED : MUTED, { minScale: 0.7 })

  if (model.empty) {
    widget.addSpacer(8)
    const empty = widget.addStack()
    empty.layoutVertically()
    empty.cornerRadius = 10
    empty.borderWidth = 1
    empty.borderColor = color(BORDER, BORDER_ALPHA)
    empty.setPadding(12, 12, 12, 12)
    addLabel(empty, "No trades in the last 24h", 12, "regular", MUTED, { center: true })
    widget.addSpacer()
  } else {
    const list = widget.addStack()
    list.layoutVertically()
    list.spacing = LAYOUT.cardSpacing

    for (let i = 0; i < model.trades.length; i++) {
      addTradeCard(list, model.trades[i])
    }
    if (model.hidden > 0) {
      addLabel(list, "+" + model.hidden + " more", 9, "semibold", MUTED)
    }
  }

  addLabel(widget, footerText(model, Date.now()), 9, model.stale || model.fromCache ? "semibold" : "regular", model.stale ? RED : DIM)
  return widget
}

function footerText(model, nowMs) {
  // Show the date when the snapshot isn't from today, so a dead bot can't look live.
  const when = sameViennaDay(model.updatedAt, nowMs)
    ? formatViennaClock(model.updatedAt)
    : formatViennaDay(model.updatedAt) + " " + formatViennaClock(model.updatedAt)
  const bits = ["updated " + when]
  if (model.stale) bits.push("STALE " + Math.round(model.ageMin) + " min")
  if (model.fromCache) bits.push("cached")
  return bits.join(" · ")
}

function addTradeCard(parent, trade) {
  // No filled backgroundColor: iOS 18+ Tinted mode turns fills into solid bars.
  const card = parent.addStack()
  card.layoutHorizontally()
  card.centerAlignContent()
  card.cornerRadius = 10
  card.borderWidth = 1
  card.borderColor = color(BORDER, BORDER_ALPHA)
  card.setPadding(3, 7, 3, 7)
  card.spacing = 5

  const value = trade.sol != null ? trade.sol : trade.pct
  // Text glyph, not a filled stack: a fill would become a solid tint bar.
  const bar = card.addText("▎")
  bar.font = Font.boldSystemFont(12)
  bar.textColor = color(tone(value))
  bar.lineLimit = 1

  const body = card.addStack()
  body.layoutVertically()
  body.spacing = 0
  // 292pt on the standard widget; scaled down on narrow phones
  const bodyW = px(292)
  body.size = new Size(bodyW, 26)

  const top = body.addStack()
  top.layoutHorizontally()
  top.centerAlignContent()
  addFittedText(top, trade.token, px(130), 14, 11, "semibold", TEXT)
  top.addSpacer()
  addFittedText(top, formatPnl(trade.sol, trade.pct), px(150), 14, 11, "bold", tone(value), { right: true })

  addLabel(body, subline(trade), 9, "regular", MUTED, { minScale: 0.7 })
}

async function runScriptable() {
  const family = typeof config !== "undefined" && config.widgetFamily ? config.widgetFamily : "large"
  const inWidget = typeof config === "undefined" || config.runsInWidget !== false
  let widget = null
  try {
    let model
    try {
      const snapshot = await loadSnapshot()
      model = buildModel(snapshot, Date.now(), family)
    } catch (err) {
      model = buildModel({}, Date.now(), family)
      model.error = errorMessage(err)
      model.ok = false
    }
    try {
      widget = renderWidget(model)
    } catch (err) {
      model = buildModel({}, Date.now(), family)
      model.error = errorMessage(err)
      model.ok = false
      widget = renderWidget(model)
    }
    Script.setWidget(widget)
    if (!inWidget) {
      if (family === "medium") await widget.presentMedium()
      else if (family === "small") await widget.presentSmall()
      else await widget.presentLarge()
    }
  } catch (err) {
    try {
      const fallback = new ListWidget()
      fallback.backgroundColor = color(BG)
      addLabel(fallback, "Trading Bot", 12, "semibold", TEXT)
      Script.setWidget(fallback)
    } catch (err2) {}
  } finally {
    Script.complete()
  }
}

const TradingBotWidget = {
  APP_URL: APP_URL,
  SNAPSHOT_URL: SNAPSHOT_URL,
  REFRESH_MINUTES: REFRESH_MINUTES,
  MAX_ROWS: MAX_ROWS,
  REQUEST_TIMEOUT_S: REQUEST_TIMEOUT_S,
  parseViennaLabel: parseViennaLabel,
  parseTime: parseTime,
  formatViennaClock: formatViennaClock,
  formatSol: formatSol,
  formatSignedSol: formatSignedSol,
  formatPct: formatPct,
  directionMark: directionMark,
  formatPnl: formatPnl,
  openPnl: openPnl,
  buildModel: buildModel,
  subline: subline,
  tone: tone,
  renderWidget: renderWidget,
  loadSnapshot: loadSnapshot,
  fetchSnapshot: fetchSnapshot,
  writeCache: writeCache,
  errorMessage: errorMessage,
  runScriptable: runScriptable,
  estimateHeight: estimateHeight,
  LAYOUT: LAYOUT,
  packVisible: packVisible,
  positionsFrom: positionsFrom,
  realizedFromEquity: realizedFromEquity,
  footerText: footerText,
  formatViennaDay: formatViennaDay,
  viennaOffsetMs: viennaOffsetMs,
  STALE_MINUTES: STALE_MINUTES,
}

try {
  if (typeof module !== "undefined" && module && module.exports) {
    module.exports = TradingBotWidget
  }
} catch (err) {}

if (typeof Script !== "undefined") {
  await runScriptable()
}
