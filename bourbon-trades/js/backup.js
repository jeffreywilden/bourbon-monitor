import { getAll, mergeAll, setSetting } from './db.js';
import { todayISO } from './util.js';
import { qty } from './model.js';

/** Save a file: share sheet on iPhone (→ Save to Files / AirDrop), download elsewhere. */
async function saveFile(filename, text, mime) {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}

export async function exportJSON() {
  const [friends, trades, settings] = await Promise.all([getAll('friends'), getAll('trades'), getAll('settings')]);
  const data = {
    app: 'bourbon-trades',
    version: 1,
    exportedAt: new Date().toISOString(),
    friends,
    trades,
    settings: settings.filter((s) => s.key !== 'lastBackupAt'),
  };
  const ok = await saveFile(`bourbon-trades-backup-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  if (ok) await setSetting('lastBackupAt', new Date().toISOString());
  return ok;
}

/** Merge a backup file into this device. Records with the same id are overwritten. */
export async function importJSON(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn’t a valid backup (couldn’t read JSON).');
  }
  if (data?.app !== 'bourbon-trades' || !Array.isArray(data.trades) || !Array.isArray(data.friends)) {
    throw new Error('That file isn’t a Bourbon Trades backup.');
  }
  const valid = (r) => r && typeof r.id === 'string';
  const friends = data.friends.filter(valid);
  const trades = data.trades.filter(valid);
  const settings = (data.settings || []).filter((s) => s && typeof s.key === 'string');
  await mergeAll({ friends, trades, settings });
  return { friends: friends.length, trades: trades.length };
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per bottle (and per cash payment) — opens in Numbers/Excel/Sheets. */
export async function exportCSV() {
  const [friends, trades] = await Promise.all([getAll('friends'), getAll('trades')]);
  const names = new Map(friends.map((f) => [f.id, f.name]));
  const rows = [['Trade date', 'Status', 'Archived', 'Friend', 'Direction', 'Item', 'Distillery', 'Size', 'Proof', 'Age',
    'Condition', 'Qty', 'Unit value', 'Total value', 'Tracking', 'Notes', 'Trade ID']];
  trades.sort((a, b) => (b.tradeDate || '').localeCompare(a.tradeDate || ''));
  for (const t of trades) {
    const friend = names.get(t.friendId) || t.friendName || '';
    const tracking = (t.shipments || []).map((s) => `${s.direction === 'out' ? 'Out' : 'In'} ${s.carrier} ${s.trackingNumber}`).join('; ');
    const base = [t.tradeDate, t.status, t.archived ? 'Yes' : 'No', friend];
    const add = (dir, b) => rows.push([...base, dir, b.name, b.distillery, b.size, b.proof, b.age, b.condition, qty(b),
      b.value, (Number(b.value) || 0) * qty(b), tracking, b.notes || t.notes, t.id]);
    (t.bottlesOut || []).forEach((b) => add('I give', b));
    (t.bottlesIn || []).forEach((b) => add('I get', b));
    const cash = Number(t.cash?.amount) || 0;
    if (cash) rows.push([...base, t.cash.direction === 'out' ? 'I give' : 'I get', 'Cash', '', '', '', '', '', 1, cash, cash, tracking, t.notes, t.id]);
  }
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  return saveFile(`bourbon-trades-${todayISO()}.csv`, csv, 'text/csv');
}
