import { getAll, getSetting } from '../db.js';
import { esc, money, signed, fmtDate, isIOS, isStandalone, header } from '../util.js';
import { totals, isHistory, friendName, bottleCount, statusClass } from '../model.js';

export const netClass = (n) => (n > 0.004 ? 'pos' : n < -0.004 ? 'neg' : '');

export function tradeCard(t, friendsById) {
  const tt = totals(t);
  return `<a class="card trade-card" href="#/trade/${t.id}">
    <div class="row between">
      <strong>${esc(friendName(t, friendsById))}</strong>
      <span class="chip ${statusClass(t.status)}">${esc(t.status)}</span>
    </div>
    <div class="muted small">${fmtDate(t.tradeDate)} · Give ${bottleCount(t.bottlesOut)} · Get ${bottleCount(t.bottlesIn)}${t.shipments?.length ? ' · 📦' : ''}${t.archived ? ' · Archived' : ''}</div>
    <div class="row between small">
      <span>${money(tt.give)} ⇄ ${money(tt.get)}</span>
      <span class="net ${netClass(tt.net)}">${signed(tt.net)}</span>
    </div>
  </a>`;
}

export function installBanner() {
  return isIOS && !isStandalone()
    ? `<div class="banner">📲 Tap <b>Share</b> → <b>Add to Home Screen</b>. Safari can erase saved data for websites that aren’t on your Home Screen.</div>`
    : '';
}

export default async function tradeList(el) {
  const [trades, friendsArr, lastBackup] = await Promise.all([
    getAll('trades'), getAll('friends'), getSetting('lastBackupAt'),
  ]);
  const friendsById = new Map(friendsArr.map((f) => [f.id, f]));
  const active = trades.filter((t) => !isHistory(t)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const stale = trades.length && (!lastBackup || Date.now() - new Date(lastBackup) > 30 * 864e5);
  const banners = installBanner() + (stale
    ? `<a class="banner warn" href="#/settings">💾 ${lastBackup ? 'No backup in over 30 days' : 'You haven’t backed up yet'}. Tap to export one.</a>`
    : '');

  el.innerHTML = `${header('Active Trades', `<a class="btn primary sm" href="#/trade/new">＋ New</a>`)}
    <div class="content">
      ${banners}
      ${active.length
        ? `<div class="list">${active.map((t) => tradeCard(t, friendsById)).join('')}</div>`
        : `<div class="empty">
            <div class="big">🥃</div>
            <p>No active trades.</p>
            <a class="btn primary" href="#/trade/new">Start a trade</a>
          </div>`}
    </div>`;
}
