#!/usr/bin/env node
'use strict';

const https = require('https');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const notifier = require('node-notifier');

// ─── CONFIG ───────────────────────────────────────────────────────────────────

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const COOKIES_FILE = path.join(__dirname, 'cookies.json');
const SETUP_SCRIPT = path.join(__dirname, 'setup.js');
const STATUS_FILE = path.join(__dirname, 'status.json');

// Incapsula bot-challenge fingerprints
const BOT_CHALLENGE_SIGNALS = ['NOINDEX, NOFOLLOW', 'incapsula', '_Incapsula_Resource'];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function log(msg) {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}

function notify(title, message) {
  notifier.notify({
    title,
    message,
    sound: config.notificationSound || true,
  });
}

function writeStatus(available, message) {
  const status = {
    available,
    message,
    productName: config.productName,
    productUrl: config.productUrl,
    lastChecked: new Date().toISOString(),
  };
  fs.writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2));
}

function loadCookieHeader() {
  if (!fs.existsSync(COOKIES_FILE)) return null;
  try {
    const cookies = JSON.parse(fs.readFileSync(COOKIES_FILE, 'utf8'));
    return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  } catch {
    return null;
  }
}

function refreshCookies() {
  log('Refreshing cookies via setup.js (headless browser)...');
  try {
    execFileSync(process.execPath, [SETUP_SCRIPT], { stdio: 'inherit' });
    log('Cookie refresh complete.');
    return true;
  } catch (err) {
    log(`Cookie refresh failed: ${err.message}`);
    return false;
  }
}

// ─── FETCH AND CHECK ─────────────────────────────────────────────────────────

function fetchAndCheck(cookieHeader, isRetry = false) {
  const options = {
    headers: {
      Cookie: cookieHeader,
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'Upgrade-Insecure-Requests': '1',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
    },
  };

  const req = https.get(config.productUrl, options, (res) => {
    let body = '';
    res.on('data', (chunk) => (body += chunk));
    res.on('end', () => {
      // Check for Incapsula bot challenge or empty response
      const isBotChallenge = BOT_CHALLENGE_SIGNALS.some((s) => body.includes(s));

      if (isBotChallenge || body.length < 1000) {
        if (isRetry) {
          log('Bot challenge persists after cookie refresh — notifying.');
          notify(`${config.productName} ⚠️`, 'Bot challenge after refresh — check the log');
          writeStatus(false, 'Bot challenge — cookie refresh failed');
          return;
        }
        log('Bot challenge detected — refreshing cookies and retrying...');
        const ok = refreshCookies();
        if (ok) {
          const freshHeader = loadCookieHeader();
          if (freshHeader) {
            setTimeout(() => fetchAndCheck(freshHeader, true), 3000);
            return;
          }
        }
        notify(`${config.productName} ⚠️`, 'Cookie refresh failed — check the log');
        writeStatus(false, 'Cookie refresh failed');
        return;
      }

      // Sanity check: confirm we're on the right page
      if (!body.toLowerCase().includes(config.healthCheckString)) {
        log(`WARNING: Health check string "${config.healthCheckString}" not found — page may have changed. Skipping.`);
        writeStatus(false, 'Page structure may have changed — check the log');
        return;
      }

      // Core availability check
      if (!body.includes(config.soldOutSignal)) {
        log(`🥃 SOLD-OUT TEXT GONE — sending alert for ${config.productName}!`);
        notify(`🥃 DROP ALERT: ${config.productName}`, 'May be on sale — check now!');
        writeStatus(true, 'Product appears to be available — check now!');
      } else {
        log('Still unavailable.');
        writeStatus(false, 'Product is currently unavailable');
      }
    });
  });

  req.on('error', (err) => log(`Fetch error: ${err.message}`));
  req.setTimeout(15000, () => {
    log('Request timed out');
    req.destroy();
  });
}

// ─── ENTRY POINT ─────────────────────────────────────────────────────────────

function main() {
  if (!fs.existsSync(COOKIES_FILE)) {
    log('No cookies.json found — running setup.js...');
    const ok = refreshCookies();
    if (!ok) { log('Setup failed. Exiting.'); process.exit(1); }
  }

  const cookieHeader = loadCookieHeader();
  if (!cookieHeader) {
    log('Could not load cookies. Exiting.');
    process.exit(1);
  }

  fetchAndCheck(cookieHeader);
}

main();
