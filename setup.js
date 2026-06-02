#!/usr/bin/env node
/**
 * setup.js — Headlessly completes the Wild Turkey age verification gate
 * and saves the resulting cookies to cookies.json.
 *
 * Run via:  npm run setup
 */
'use strict';

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const COOKIES_FILE = path.join(__dirname, 'cookies.json');

// Adult date of birth to pass the age gate
const DOB = { month: '01', day: '15', year: '1980' };

async function getCookies() {
  console.log('[setup] Launching headless browser...');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
  );

  console.log(`[setup] Navigating to ${config.productUrl} ...`);
  await page.goto(config.productUrl, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));

  // ── Step 1: Dismiss the Cookiebot consent banner if present ──────────────
  try {
    await page.waitForSelector('[id*="CybotCookiebot"] button', { timeout: 4000 });
    await page.evaluate(() => {
      const btn =
        document.querySelector('#CybotCookiebotDialogBodyButtonDecline') ||
        document.querySelector('#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll') ||
        document.querySelector('.CybotCookiebotDialogBodyButton');
      if (btn) btn.click();
    });
    await new Promise(r => setTimeout(r, 1000));
    console.log('[setup] Cookiebot banner dismissed.');
  } catch {
    console.log('[setup] No Cookiebot banner (or already dismissed).');
  }

  // ── Step 2: Fill and submit age gate if visible ───────────────────────────
  const ageGateVisible = await page.$('.form-control--m').catch(() => null);

  if (!ageGateVisible) {
    console.log('[setup] Age gate not visible — already past it. Saving current cookies.');
  } else {
    console.log('[setup] Age gate detected. Filling in date of birth...');

    await page.click('.form-control--m', { clickCount: 3 });
    await page.type('.form-control--m', DOB.month, { delay: 50 });

    await page.click('.form-control--d', { clickCount: 3 });
    await page.type('.form-control--d', DOB.day, { delay: 50 });

    await page.click('.form-control--y', { clickCount: 3 });
    await page.type('.form-control--y', DOB.year, { delay: 50 });

    // Check "Remember me" if present and unchecked
    const rememberChecked = await page.$eval('#remember', el => el.checked).catch(() => false);
    if (!rememberChecked) {
      await page.click('#remember').catch(() => {});
      console.log('[setup] Checked "Remember me".');
    }

    console.log('[setup] Submitting age gate...');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {}),
      page.click('.sn_btn._primary'),
    ]);

    await new Promise(r => setTimeout(r, 3000));
    console.log('[setup] Age gate submitted.');
  }

  // ── Step 3: Save cookies ──────────────────────────────────────────────────
  const cookies = await page.cookies();
  await browser.close();

  if (!cookies.length) {
    console.error('[setup] ERROR: No cookies captured.');
    process.exit(1);
  }

  fs.writeFileSync(COOKIES_FILE, JSON.stringify(cookies, null, 2));
  console.log(`[setup] ✅ Saved ${cookies.length} cookies to cookies.json`);
  console.log('[setup] Cookie names:', cookies.map(c => c.name).join(', '));
}

getCookies().catch((err) => {
  console.error('[setup] Fatal error:', err.message);
  process.exit(1);
});
