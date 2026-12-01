import { get, getAll, put } from '../db.js';
import { esc, money, signed, uid, todayISO, toast, go, header, byName } from '../util.js';
import { newTrade, newBottle, totals, STATUSES, SIZES } from '../model.js';
import { netClass } from './tradeList.js';

const SIDE_EL = { bottlesOut: 'side-out', bottlesIn: 'side-in' };

function bottleRow(b, side, i) {
  const sizes = SIZES.includes(b.size) || !b.size ? SIZES : [b.size, ...SIZES];
  const hasDetails = b.distillery || b.proof || b.age || b.condition || b.notes;
  return `<div class="card bottle" data-side="${side}" data-idx="${i}">
    <div class="row">
      <input class="grow" list="bottle-names" placeholder="Bottle name" data-f="name" value="${esc(b.name)}" autocomplete="off" aria-label="Bottle name">
      <button type="button" class="icon-btn" data-remove aria-label="Remove bottle">✕</button>
    </div>
    <div class="grid3">
      <label>Value $<input type="number" inputmode="decimal" min="0" step="0.01" data-f="value" value="${esc(b.value)}"></label>
      <label>Qty<input type="number" inputmode="numeric" min="1" step="1" data-f="quantity" value="${esc(b.quantity)}"></label>
      <label>Size<select data-f="size">${sizes.map((s) => `<option ${s === b.size ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
    </div>
    <details ${hasDetails ? 'open' : ''}>
      <summary>More details</summary>
      <div class="grid2">
        <label>Distillery<input data-f="distillery" value="${esc(b.distillery)}"></label>
        <label>Proof<input inputmode="decimal" data-f="proof" value="${esc(b.proof)}"></label>
        <label>Age<input data-f="age" placeholder="e.g. 12 yr" value="${esc(b.age)}"></label>
        <label>Condition<input data-f="condition" placeholder="Sealed, 95% fill…" value="${esc(b.condition)}"></label>
      </div>
      <label>Notes<input data-f="notes" value="${esc(b.notes)}"></label>
    </details>
  </div>`;
}

export default async function tradeEdit(el, id, presetFriendId) {
  const [friendsArr, trades] = await Promise.all([getAll('friends'), getAll('trades')]);
  friendsArr.sort(byName);

  const existing = id ? await get('trades', id) : null;
  if (id && !existing) {
    el.innerHTML = `${header('Not found', '', '#/trades')}<div class="empty"><p>That trade no longer exists.</p></div>`;
    return;
  }
  const isNew = !existing;
  const t = isNew ? newTrade(presetFriendId || '') : JSON.parse(JSON.stringify(existing));
  t.cash ||= { amount: '', direction: 'out' };
  if (isNew) { t.bottlesOut.push(newBottle()); t.bottlesIn.push(newBottle()); }

  const knownNames = [...new Set(trades.flatMap((x) => [...(x.bottlesOut || []), ...(x.bottlesIn || [])])
    .map((b) => b.name.trim()).filter(Boolean))].sort();

  const backHref = isNew ? '#/trades' : `#/trade/${t.id}`;
  el.innerHTML = `${header(isNew ? 'New Trade' : 'Edit Trade', `<button class="btn primary sm" type="submit" form="trade-form">Save</button>`, backHref)}
  <form id="trade-form" class="content form" novalidate>
    <section class="card">
      <label>Trading with
        <select name="friendId">
          <option value="">Choose a friend…</option>
          ${friendsArr.map((f) => `<option value="${f.id}" ${f.id === t.friendId ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
          <option value="__new" ${!friendsArr.length ? 'selected' : ''}>＋ New friend…</option>
        </select>
      </label>
      <div id="new-friend" class="grid2" ${friendsArr.length ? 'hidden' : ''}>
        <label>Name<input name="nfName" autocomplete="off" autocapitalize="words"></label>
        <label>Mobile #<input name="nfPhone" type="tel" inputmode="tel" autocomplete="off"></label>
      </div>
      <div class="grid2">
        <label>Date<input type="date" name="tradeDate" value="${esc(t.tradeDate)}"></label>
        <label>Status<select name="status">${STATUSES.map((s) => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      </div>
    </section>

    <h2 class="section-title give">I give</h2>
    <div id="side-out"></div>
    <button type="button" class="btn ghost block" data-add="bottlesOut">＋ Add a bottle I’m giving</button>

    <h2 class="section-title get">I get</h2>
    <div id="side-in"></div>
    <button type="button" class="btn ghost block" data-add="bottlesIn">＋ Add a bottle I’m getting</button>

    <section class="card">
      <h3>Cash to even it out <span class="muted small">(optional)</span></h3>
      <div class="grid2">
        <label>Amount $<input name="cashAmount" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(t.cash.amount)}"></label>
        <label>Who pays
          <select name="cashDirection">
            <option value="out" ${t.cash.direction === 'out' ? 'selected' : ''}>I pay them</option>
            <option value="in" ${t.cash.direction === 'in' ? 'selected' : ''}>They pay me</option>
          </select>
        </label>
      </div>
    </section>

    <section class="card"><label>Notes<textarea name="notes" rows="3">${esc(t.notes)}</textarea></label></section>
    <button class="btn primary block" type="submit">Save trade</button>
    <datalist id="bottle-names">${knownNames.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
  </form>
  <div class="totals-bar" id="totals"></div>`;

  const form = el.querySelector('#trade-form');

  const renderSide = (side) => {
    el.querySelector('#' + SIDE_EL[side]).innerHTML = t[side].length
      ? t[side].map((b, i) => bottleRow(b, side, i)).join('')
      : `<p class="muted small pad">No bottles on this side.</p>`;
  };
  const renderTotals = () => {
    const tt = totals(t);
    el.querySelector('#totals').innerHTML =
      `<span>Give <b>${money(tt.give)}</b></span><span>Get <b>${money(tt.get)}</b></span><span class="net ${netClass(tt.net)}">${signed(tt.net)}</span>`;
  };
  renderSide('bottlesOut');
  renderSide('bottlesIn');
  renderTotals();

  form.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (f) {
      const row = e.target.closest('.bottle');
      t[row.dataset.side][+row.dataset.idx][f] = e.target.value;
    } else if (e.target.name === 'cashAmount') {
      t.cash.amount = e.target.value;
    } else if (e.target.name === 'cashDirection') {
      t.cash.direction = e.target.value;
    }
    renderTotals();
  });

  form.addEventListener('change', (e) => {
    if (e.target.name === 'friendId') {
      const isNewFriend = e.target.value === '__new';
      el.querySelector('#new-friend').hidden = !isNewFriend;
      if (isNewFriend) form.nfName.focus();
    }
    if (e.target.name === 'cashDirection') { t.cash.direction = e.target.value; renderTotals(); }
  });

  form.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      const side = add.dataset.add;
      t[side].push(newBottle());
      renderSide(side);
      el.querySelector(`#${SIDE_EL[side]} .bottle:last-child input[data-f="name"]`)?.focus();
      return;
    }
    if (e.target.closest('[data-remove]')) {
      const row = e.target.closest('.bottle');
      t[row.dataset.side].splice(+row.dataset.idx, 1);
      renderSide(row.dataset.side);
      renderTotals();
    }
  });

  let saving = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (saving) return;
    const fd = new FormData(form);
    const clean = (list) => list.filter((b) => b.name.trim()).map((b) => ({ ...b, name: b.name.trim() }));
    const bottlesOut = clean(t.bottlesOut);
    const bottlesIn = clean(t.bottlesIn);
    const cashAmount = Number(fd.get('cashAmount')) || 0;

    let friendId = fd.get('friendId');
    const nfName = String(fd.get('nfName') || '').trim();
    if (!friendId) return toast('Choose who you’re trading with');
    if (friendId === '__new' && !nfName) { form.nfName.focus(); return toast('Enter your friend’s name'); }
    if (!bottlesOut.length && !bottlesIn.length && !cashAmount) return toast('Add at least one bottle');

    saving = true;
    try {
      const now = new Date().toISOString();
      if (friendId === '__new') {
        const friend = { id: uid(), name: nfName, phone: String(fd.get('nfPhone') || '').trim(), notes: '', createdAt: now };
        await put('friends', friend);
        friendId = friend.id;
        t.friendName = friend.name;
      } else {
        t.friendName = friendsArr.find((f) => f.id === friendId)?.name || t.friendName;
      }
      Object.assign(t, {
        friendId,
        tradeDate: fd.get('tradeDate') || todayISO(),
        status: fd.get('status'),
        bottlesOut,
        bottlesIn,
        cash: { amount: cashAmount ? String(cashAmount) : '', direction: fd.get('cashDirection') },
        notes: String(fd.get('notes') || '').trim(),
        updatedAt: now,
      });
      await put('trades', t);
      toast('Trade saved');
      go(`#/trade/${t.id}`);
    } catch (err) {
      saving = false;
      console.error(err);
      toast('Couldn’t save: ' + err.message);
    }
  });
}
