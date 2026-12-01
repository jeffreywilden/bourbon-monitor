# Bourbon Trades

An iPhone web app for tracking bourbon trades with friends: who you traded with, the bottles on each side and their values, cash to even things out, shipping and tracking numbers, and a searchable history. You can text a trade summary straight from the app.

Everything is saved **only on your phone** (in the browser's IndexedDB). There's no server, no account and nothing to install from an app store.

## Features
- Trades with any number of bottles on each side (name, value, quantity, size, distillery, proof, age, condition, notes)
- Optional cash adjustment and running totals showing who came out ahead
- Status steps: Proposed → Agreed → Shipped → Received → Complete (or Cancelled)
- Tracking numbers per direction, with carrier auto-detected (UPS, FedEx, USPS, DHL) and a link to the carrier's tracking page
- **Share trade…** (iOS share sheet) and **Text {friend}** (opens Messages with the summary filled in)
- History with search, a year filter and totals; a running net value per friend
- Backup/restore (.json), spreadsheet export (.csv), delete history, erase everything
- Works offline once it's installed to your Home Screen

## Put it online (GitHub Pages, free)
This app lives in the `bourbon-trades/` folder of the `bourbon-monitor` repo.

1. On GitHub, open the `bourbon-monitor` repo → **Settings → Pages**, set **Source** to *Deploy from a branch*, pick `main` and `/ (root)`, and save.
2. After a minute, the app is live at `https://<you>.github.io/bourbon-monitor/bourbon-trades/`.

Free GitHub accounts only offer Pages for **public** repos. The repo holds only code, never your trade data (that stays on your phone). If you'd rather keep the repo private, drag this `bourbon-trades/` folder onto [Netlify Drop](https://app.netlify.com/drop) instead.

## Install on your iPhone
1. Open the URL in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open **Trades** from your Home Screen from now on.

> **Important:** Safari can erase saved data for websites you haven't opened in 7 days. Apps added to the Home Screen are exempt, so use the Home Screen icon. Deleting the icon also deletes its data. Export a backup from **Settings** now and then (the app reminds you after 30 days).

## Updating the app
After changing any file, bump `CACHE` in `sw.js` (for example `bourbon-trades-v2`) and push. The phone picks up the new version the next time the app is opened (sometimes it takes a second launch).

## Run it locally
From inside this `bourbon-trades/` folder:
```bash
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Files
- `index.html`: app shell and tab bar
- `css/app.css`: styles (light and dark mode)
- `js/app.js`: router
- `js/db.js`: IndexedDB storage
- `js/model.js`: trade/bottle data model and totals
- `js/views/*`: screens
- `js/share.js`, `js/tracking.js`, `js/backup.js`: texting/sharing, carriers, backup
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and Home Screen install
