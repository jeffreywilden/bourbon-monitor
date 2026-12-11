# Setup: Capturing Your Costco Auth Token

The Costco mobile app talks to an internal API that isn't public. You need to capture
your auth token once using a man-in-the-middle proxy on a modified APK. After that,
the token works programmatically until it expires (usually days to weeks).

---

## Prerequisites

- Node.js (for apk-mitm)
- Android Studio (for the emulator)
- Python 3.11+ (for the checker)
- A Costco membership login

---

## Step 1 — Install tools

```bash
npm install -g apk-mitm
```

---

## Step 2 — Get the Costco APK

Download the Costco app APK from a trusted source (APKPure, APKMirror, or extract
from an Android device you own via `adb pull`):

```bash
# If you have a physical Android device connected:
adb shell pm path com.costco.app.android
# Then pull the path it prints, e.g.:
adb pull /data/app/~~...==/com.costco.app.android-1/base.apk Costco.apk
```

---

## Step 3 — Patch the APK to disable SSL pinning

```bash
apk-mitm Costco.apk
# Outputs: Costco-patched.apk
```

---

## Step 4 — Start a proxy

```bash
mitmweb --mode regular@8082
# Opens web UI at http://127.0.0.1:8081
```

---

## Step 5 — Set up the Android emulator

1. Open Android Studio → Device Manager → create a Pixel emulator (API 30+ recommended)
2. Install the patched APK: drag-and-drop `Costco-patched.apk` onto the emulator
3. Configure the emulator proxy:
   - Click the `...` (Extended Controls) in the emulator sidebar
   - Settings → Proxy → Manual proxy configuration
   - Host: your Mac's local IP (run `ipconfig getifaddr en0`)
   - Port: `8082`
4. Install the mitmproxy certificate:
   - In the emulator browser, navigate to `http://mitm.it`
   - Download and install the Android cert as a user certificate

---

## Step 6 — Capture the token

1. Open the patched Costco app in the emulator
2. Log in with your Costco credentials
3. Tap the warehouse tab and browse inventory (triggers the authenticated API calls)
4. In the mitmweb UI (http://127.0.0.1:8081), filter by `gdx-api-mobileapps.costco.com`
5. Find a POST request to `/whmodebffservice/items`
6. Copy the value of the `whmod` request header

---

## Step 7 — Configure the checker

```bash
export COSTCO_WHMOD="your-whmod-value-here"
```

Or add it to `config.yaml`:
```yaml
auth:
  whmod: "your-whmod-value-here"
```

**Never commit a real token to git.** The `.gitignore` excludes `.env` files.

---

## Step 8 — Find your warehouse IDs

Your warehouse ID is the numeric code Costco uses internally.

Option A — Costco website:
1. Go to costco.com → Warehouse Finder
2. Find your warehouse and click it
3. The URL will contain the ID, e.g. `costco.com/warehouse-locations/city-name-123.html` → ID is `123`

Option B — Warehouse Runner:
Search for a bourbon at `app.warehouserunner.com` and look at the warehouse table — IDs show in the URLs.

Add your warehouses to `config.yaml`:
```yaml
warehouses:
  - id: "123"
    name: "My Costco"
  - id: "456"
    name: "Nearby Costco"
```

---

## Running the checker

```bash
# Install dependencies
pip install -r requirements.txt

# One-shot check
python check.py

# Watch mode (polls every 5 minutes by default)
python check.py --watch

# Check every 2 minutes
python check.py --watch 120

# Only show what's in stock
python check.py --in-stock-only

# Check a specific warehouse
python check.py --warehouse 123

# Check a specific bourbon
python check.py --bourbon "buffalo trace"
```

---

## Token expiry

If you start getting HTTP 401 or empty results, your `whmod` token has expired.
Repeat steps 4–6 to capture a fresh one. The app stays logged in, so you just need
to browse the warehouse tab again and grab the new header value.
