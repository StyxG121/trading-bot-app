# Trading Bot

Mobile dashboard for an AI memecoin trading bot. It is a static PWA: install it from Safari, Chrome, or Edge and it opens in its own window, without the browser toolbar.

The same dashboard is a Windows app. The installer is the GitHub Release tagged `desktop-v1.0.1`. It is read-only and loads the same snapshot as this site. On a 1920×1080 window the dashboard is full width; below 1280px it stays the phone layout.

Paper mode shows the latest snapshot. Real mode keeps the same layout and stays on **Not live yet** until that side of the file has trades or equity.

Numbers are SOL. A USD estimate appears when CoinGecko (or, if that fails, Jupiter) returns a SOL price. If both fail, the SOL figures stay and the dollar line is hidden.

## Run locally

```bash
npm install
npm test
npm run dev
```

Open the URL Vite prints. Production build:

```bash
npm run build
npm run preview
```

`npm run build` typechecks, then writes static files to `dist/`.

## Data

The app loads one JSON document. The bundled file is `public/data/snapshot.json`. Replace that file and redeploy, or point the app at another URL:

- Query string: `/?data=https://example.com/snapshot.json`
- Settings (gear) → Snapshot URL, saved in `localStorage`

The query string wins over the saved URL. The saved URL wins over the bundled file. The host that serves a custom URL must send `Access-Control-Allow-Origin` for this site.

The snapshot is fetched on load, every 60 seconds, and whenever the app regains focus. “Updated” is the snapshot’s `as_of_vienna` clock. “Synced” is the last successful fetch, also shown in Europe/Vienna.

Missing fields render as an em dash or an empty state. The UI does not fill gaps with made-up balances, scores, or chart points. `0` is shown when the file says `0`.

### Shape

```json
{
  "as_of_vienna": "23 Nov 2026, 01:26",
  "as_of_iso": "2026-11-23T01:26:41+01:00",
  "zone": "Europe/Vienna (CET, UTC+1)",
  "mode": "PAPER ONLY until an explicit go-live",
  "paper": {
    "start_bankroll_sol": 10,
    "bankroll_sol": 9.855991,
    "gross_pnl_sol": -0.133411,
    "net_pnl_sol": -0.144009,
    "wins": 0,
    "losses": 1,
    "win_rate_pct": 0,
    "open_count": 0,
    "open": [],
    "days_left": 6.8,
    "week_end": "Sun 29 Nov 2026, 20:00",
    "equity": [{ "label": "22 Nov start", "value": 10 }, { "label": "22 Nov 21:09", "value": 9.855991 }],
    "closed_trades": [],
    "budget_pnl": [],
    "activity": [],
    "rules_version": "v3",
    "rules_date": "22 Nov 2026",
    "key_rules": [],
    "lessons": [],
    "toptraders": []
  },
  "real": {
    "status": "Not live, waiting for go-live",
    "wallet": null,
    "chain": "Solana (Phantom)",
    "balance_sol": 0,
    "planned_budget_usd": "$400-500",
    "leverage_rules": []
  }
}
```

Equity labels with a clock (`22 Nov 21:09`, `22 Nov 2026, 21:09`) are placed in Europe/Vienna using the offset on `as_of_iso`. `22 Nov start` is the start of that calendar day. LIVE / 1H / 4H / 1D / 1W keep only marks inside that window before `as_of_iso`. A window with no marks says so. It does not reuse older points.

`paper.activity` feeds the Scanner card (latest scan’s pool count, pass/warn/fail line, and near misses) and the activity tape. Closed trades become Bought and Sold rows. A monitor line at the same minute as a sale is not repeated.

## Install

The manifest is `public/manifest.webmanifest` (`display: standalone`, icons at 192 and 512, plus a maskable icon). `public/sw.js` is the service worker and handles fetch, which is what Edge and Chrome require before they offer Install app.

- iPhone: Share → Add to Home Screen. The status bar uses the black theme.
- Android: Chrome menu → Install app, or Add to Home screen. The same steps are in Settings.
- Windows: open the site in Edge or Chrome and choose Install app (address-bar icon, or the menu → Apps → Install Trading Bot). The installed app is a Start menu entry and its own window. No separate download.

## Windows desktop app

The desktop build is a [Tauri](https://v2.tauri.app/) window around this dashboard. Tauri is used instead of Electron because Windows 11 already has the WebView2 runtime, so the installer is a few megabytes and does not ship a second browser. The window is read-only: navigation stays inside the app, popups are blocked, and the page has no filesystem or shell access. There are no trading, signing, wallet, or transfer controls.

`npm run build:desktop` sets `VITE_DESKTOP=true`. That build loads `https://styxg121.github.io/trading-bot-app/data/snapshot.json`, the same file GitHub Pages serves to the phone. It still refreshes on load, every 60 seconds, and when the window regains focus. If that snapshot’s clock is more than 90 minutes old, or a refresh fails after a good load, a banner shows **Stale data**.

GitHub Actions workflow `Windows desktop` runs on a `windows-latest` runner when desktop or dashboard source changes (snapshot-only pushes do not). It uploads the NSIS installer as the artifact `trading-bot-windows` and as a Release asset on the tag `desktop-v1.0.1`. GitHub names that asset `Trading.Bot_1.0.1_x64-setup.exe` (a dot stands in for the space). The window opens maximized at 1920×1080 and can be resized.

Install on Windows 11:

1. Download [Trading.Bot_1.0.1_x64-setup.exe](https://github.com/StyxG121/trading-bot-app/releases/download/desktop-v1.0.1/Trading.Bot_1.0.1_x64-setup.exe).
2. Open it. SmartScreen says “Windows protected your PC” because the installer is unsigned. Click **More info**, then **Run anyway**.
3. Finish the installer. It installs for the current user and does not ask for an administrator password. Open **Trading Bot** from the Start menu. The last installer page can also add a desktop shortcut. Right-click the Start menu entry and choose **Pin to taskbar** if you want it on the taskbar.

The first launch can show the same SmartScreen prompt. Use **More info** → **Run anyway** again. Numbers update on their own after that. Install a newer build only when the dashboard UI changes.

## Live app (GitHub Pages)

The public site is [https://styxg121.github.io/trading-bot-app/](https://styxg121.github.io/trading-bot-app/).

On a phone, open that link, then:

- iPhone: Share → Add to Home Screen
- Android: Chrome menu → Install app, or Add to Home Screen
- Windows: Edge or Chrome → Install app

The production build uses the `/trading-bot-app/` base path. Local `npm run dev` still uses `/`. GitHub Actions sets `GITHUB_PAGES=true` on `npm run build` and deploys `dist/` with `actions/deploy-pages`.

To refresh the numbers, run `/workspace/trading/push_app_snapshot.sh` on the bot box. It regenerates `public/data/snapshot.json` from the paper-trading book and pushes only that file to this repo, which triggers a Pages rebuild.

## Deploy on Vercel from Origin

The site is static. Vercel only has to build it.

1. Push this project to Origin.
2. In Vercel, create a project and import the Origin repository (connect Origin under Vercel’s git integrations if it is not listed yet).
3. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`. No environment variables are required.
4. Deploy.

If the Vercel importer does not list Origin, run `npx vercel` from this folder after `npm run build` and link a project. The output is still `dist/`.

`vercel.json` tells Vercel not to cache `/data/*` or `/sw.js`, so a replaced snapshot and a new service worker show up on the next visit.

To publish a new book, commit a new `public/data/snapshot.json` and redeploy, or leave the deployment alone and open `/?data=` against a URL you update in place.
