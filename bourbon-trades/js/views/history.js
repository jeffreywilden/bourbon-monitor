import { getAll } from '../db.js';
import { esc, money, signed, header } from '../util.js';
import { totals, isHistory, friendName, bottleCount } from '../model.js';
import { tradeCard, netClass } from './tradeList.js';

export default async function history(el) {
  const [trades, friendsArr] = await Promise.all([getAll('trades'), getAll('friends')]);
  const friendsById = new Map(friendsArr.map((f) => [f.id, f]));
  const past = trades.filter(isHistory).sort((a, b) => (b.tradeDate || '').localeCompare(a.tradeDate || '') || b.updatedAt.localeCompare(a.updatedAt));
  const years = [...new Set(past.map((t) => (t.tradeDate || '').slice(0, 4)).filter(Boolean))].sort().reverse();

  el.innerHTML = `${header('History')}
  <div class="content">
    ${past.length ? `
    <div class="filters">
      <input type="search" id="q" placeholder="Search friend or bottle" autocomplete="off" aria-label="Search">
      <select id="year" aria-label="Year"><option value="">All years</option>${years.map((y) => `<option>${y}</option>`).join('')}</select>
    </div>
    <div id="stats"></div>
    <div id="results" class="list"></div>` : `
    <div class="empty"><div class="big">📜</div><p>Completed, cancelled and archived trades show up here.</p></div>`}
  </div>`;
  if (!past.length) return;

  const q = el.querySelector('#q');
  const year = el.querySelector('#year');

  const update = () => {
    const term = q.value.trim().toLowerCase();
    const list = past.filter((t) => {
      if (year.value && !(t.tradeDate || '').startsWith(year.value)) return false;
      if (!term) return true;
      const hay = [friendName(t, friendsById), t.notes, ...[...t.bottlesOut, ...t.bottlesIn].flatMap((b) => [b.name, b.distillery])]
        .join(' ').toLowerCase();
      return hay.includes(term);
    });

    const counted = list.filter((t) => t.status !== 'Cancelled');
    const sum = counted.reduce((acc, t) => {
      const tt = totals(t);
      acc.give += tt.give; acc.get += tt.get;
      acc.out += bottleCount(t.bottlesOut); acc.in += bottleCount(t.bottlesIn);
      return acc;
    }, { give: 0, get: 0, out: 0, in: 0 });

    el.querySelector('#stats').innerHTML = `<section class="card stats">
      <div><span class="muted small">Trades</span><b>${counted.length}</b></div>
      <div><span class="muted small">Bottles out / in</span><b>${sum.out} / ${sum.in}</b></div>
      <div><span class="muted small">Value out / in</span><b>${money(sum.give)} / ${money(sum.get)}</b></div>
      <div><span class="muted small">Net</span><b class="net ${netClass(sum.get - sum.give)}">${signed(sum.get - sum.give)}</b></div>
    </section>${list.length !== counted.length ? `<p class="muted small pad">Cancelled trades aren’t counted in totals.</p>` : ''}`;

    el.querySelector('#results').innerHTML = list.length
      ? list.map((t) => tradeCard(t, friendsById)).join('')
      : `<p class="muted center pad">No trades match “${esc(q.value)}”.</p>`;
  };

  q.addEventListener('input', update);
  year.addEventListener('change', update);
  update();
}
