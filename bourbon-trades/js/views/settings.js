import { getAll, getSetting, setSetting, clearAll, deleteTrades, requestPersist } from '../db.js';
import { esc, fmtDate, toast, header, isStandalone } from '../util.js';
import { isHistory } from '../model.js';
import { exportJSON, importJSON, exportCSV } from '../backup.js';
import { installBanner } from './tradeList.js';

export default async function settings(el) {
  const [trades, friendsArr, yourName, lastBackup, persisted] = await Promise.all([
    getAll('trades'), getAll('friends'), getSetting('yourName', ''), getSetting('lastBackupAt'), requestPersist(),
  ]);
  const historyCount = trades.filter(isHistory).length;

  el.innerHTML = `${header('Settings')}
  <div class="content">
    ${installBanner()}
    <section class="card form">
      <label>Your name <span class="muted small">(used in texts you send)</span>
        <input id="your-name" value="${esc(yourName)}" autocapitalize="words" placeholder="Me">
      </label>
    </section>

    <section class="card">
      <h3>Backup</h3>
      <p class="muted small">Your trades are saved only on this phone. Export a backup now and then to Files or iCloud Drive, so you can restore them on a new phone or if Safari data gets cleared.</p>
      <p class="small">Last backup: <b>${lastBackup ? fmtDate(lastBackup) : 'never'}</b></p>
      <div class="stack">
        <button class="btn primary block" id="export">Export backup (.json)</button>
        <label class="btn block file-btn">Restore from backup…<input type="file" id="import" accept=".json,application/json" hidden></label>
        <button class="btn block" id="csv">Export spreadsheet (.csv)</button>
      </div>
      <p class="muted small">Restoring adds trades from the file to this phone; trades already here with the same ID are replaced.</p>
    </section>

    <section class="card">
      <h3>Storage</h3>
      <p class="small">${trades.length} trade${trades.length === 1 ? '' : 's'} · ${friendsArr.length} friend${friendsArr.length === 1 ? '' : 's'}</p>
      <p class="muted small">${isStandalone() ? 'Running from your Home Screen ✓' : 'Running in the browser. Add to your Home Screen to keep data safe.'}${persisted ? ' · Persistent storage granted ✓' : ''}</p>
    </section>

    <section class="card danger-zone">
      <h3>Clear data</h3>
      <div class="stack">
        <button class="btn block" id="clear-history" ${historyCount ? '' : 'disabled'}>Delete all history (${historyCount} trade${historyCount === 1 ? '' : 's'})</button>
        <button class="btn danger block" id="clear-all">Erase everything on this phone</button>
      </div>
    </section>

    <p class="muted small center">Bourbon Trades · data stays on this device</p>
  </div>`;

  el.querySelector('#your-name').addEventListener('change', async (e) => {
    await setSetting('yourName', e.target.value.trim());
    toast('Name saved');
  });

  el.querySelector('#export').addEventListener('click', async () => {
    if (await exportJSON()) { toast('Backup exported'); await settings(el); }
  });

  el.querySelector('#csv').addEventListener('click', () => exportCSV());

  el.querySelector('#import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const r = await importJSON(file);
      toast(`Restored ${r.trades} trades, ${r.friends} friends`);
      await settings(el);
    } catch (err) {
      alert(err.message);
    } finally {
      e.target.value = '';
    }
  });

  el.querySelector('#clear-history').addEventListener('click', async () => {
    if (!confirm(`Permanently delete ${historyCount} completed, cancelled and archived trades? Active trades are kept. This can’t be undone.`)) return;
    await deleteTrades(trades.filter(isHistory).map((t) => t.id));
    toast('History cleared');
    await settings(el);
  });

  el.querySelector('#clear-all').addEventListener('click', async () => {
    if (trades.length && confirm('Export a backup before erasing? (Recommended)')) {
      if (!(await exportJSON())) return toast('Backup cancelled, nothing erased');
    }
    const typed = prompt('This permanently erases all trades, friends and settings on this phone.\n\nType DELETE to confirm.');
    if (typed?.trim().toUpperCase() !== 'DELETE') return toast('Nothing erased');
    await clearAll();
    toast('All data erased');
    await settings(el);
  });
}
