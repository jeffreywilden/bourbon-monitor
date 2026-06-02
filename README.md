# Bourbon Monitor 🥃

Automatically monitors a Wild Turkey product page and alerts you the moment it goes on sale — via a native desktop notification **and** a live browser dashboard with a visual and audible alert.

Handles age verification and bot protection automatically — no manual cookie hunting required.

---

## Requirements

- [Node.js](https://nodejs.org) v18 or higher
- macOS, Windows, or Linux
- A cron-capable shell (macOS/Linux) — Windows users can use Task Scheduler manually

---

## Quick Start

```bash
# 1. Clone and install dependencies
git clone https://github.com/YOUR_USERNAME/bourbon-monitor.git
cd bourbon-monitor
npm install

# 2. (Optional) Edit config.json to change the product URL or check interval

# 3. Run setup + install the background cron job
npm start

# 4. Open the live dashboard in your browser
npm run dashboard
```

Then open **http://localhost:4242** and leave that tab open. You'll get both a desktop notification and a full-screen browser alert with a chime the moment the product becomes available.

---

## Configuration

Edit **`config.json`** before running `npm start`:

| Key | Description | Default |
|-----|-------------|---------|
| `productUrl` | Full URL of the product page to monitor | Wild Turkey Austin Nichols page |
| `productName` | Display name used in notifications | `"Wild Turkey Austin Nichols Archives"` |
| `soldOutSignal` | Text that appears when unavailable | `"no longer available"` |
| `healthCheckString` | Text that confirms the page loaded correctly | `"austin-nichols"` |
| `checkIntervalMinutes` | How often to check (in minutes) | `5` |
| `notificationSound` | macOS notification sound name | `"Glass"` |

---

## NPM Scripts

| Command | What it does |
|---------|-------------|
| `npm start` | Run setup (get cookies) then install the cron job |
| `npm run setup` | Re-run the headless browser to refresh cookies |
| `npm run check` | Run a single manual check right now |
| `npm run dashboard` | Start the live browser dashboard at http://localhost:4242 |
| `npm run install-cron` | Install the cron job only |
| `npm run uninstall-cron` | Remove the cron job |
| `npm run log` | Tail the live monitor log |

---

## How It Works

1. **`npm run setup`** launches a headless Chromium browser, navigates to the product page, automatically completes the age verification gate, and saves the session cookies to `cookies.json`.
2. **`check.js`** runs on a cron schedule, loads those cookies, fetches the product page, and writes the result to `status.json`.
3. If the sold-out message disappears → fires a native desktop notification.
4. If the site's bot protection blocks the request → automatically re-runs setup to refresh cookies, then retries.
5. **`server.js`** serves the dashboard and streams live status updates to the browser via Server-Sent Events (SSE). When availability changes, the dashboard triggers a full-screen alert and plays an audible chime.

---

## Dashboard

Run `npm run dashboard` and open **http://localhost:4242**.

- **Glowing orb** — pulses green when available, red when unavailable
- **Live status badge** with real-time updates via SSE
- **Full-screen alert** with a "Buy Now" link when the product goes on sale
- **Audible chime** plays automatically in the browser on status change
- **Test Alert button** — simulate the available state to verify your audio and visual alerts are working

---

## Stopping the Monitor

```bash
npm run uninstall-cron
```

---

## Notes

- `cookies.json`, `monitor.log`, and `status.json` are excluded from Git (see `.gitignore`) — these are local to your machine.
- The monitor only alerts you; it does not auto-purchase anything.
- Cookie sessions typically last several days. If you see a `⚠️ Cookie refresh failed` notification, run `npm run setup` manually.
