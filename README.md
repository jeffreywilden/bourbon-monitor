# Bourbon Monitor 🥃

Automatically monitors a Wild Turkey product page and sends a native desktop notification the moment it goes on sale.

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

# 3. Run setup + install cron in one command
npm start
```

That's it. The monitor runs every 5 minutes in the background and alerts you when the product becomes available.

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
| `npm run install-cron` | Install the cron job only |
| `npm run uninstall-cron` | Remove the cron job |
| `npm run log` | Tail the live monitor log |

---

## How It Works

1. **`npm run setup`** launches a headless Chromium browser, navigates to the product page, automatically completes the age verification gate, and saves the session cookies to `cookies.json`.
2. **`check.js`** runs on a cron schedule, loads those cookies, and fetches the product page.
3. If the sold-out message disappears → fires a desktop notification.
4. If the site's bot protection blocks the request → automatically re-runs setup to refresh cookies, then retries.

---

## Stopping the Monitor

```bash
npm run uninstall-cron
```

---

## Notes

- `cookies.json` and `monitor.log` are excluded from Git (see `.gitignore`) — these are local to your machine.
- The monitor only alerts you; it does not auto-purchase anything.
- Cookie sessions typically last several days. If you see a `⚠️ Cookie refresh failed` notification, run `npm run setup` manually.
