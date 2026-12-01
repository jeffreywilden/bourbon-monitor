import { get, put, del, getSetting } from '../db.js';
import { esc, money, signed, fmtDate, todayISO, toast, go, header } from '../util.js';
import { totals, FLOW, isHistory, bottleLabel, bottleValue, statusClass } from '../model.js';
import { CARRIERS, detectCarrier, trackingUrl, cleanTracking } from '../tracking.js';
import { tradeSummary, shareText, smsHref } from '../share.js';
import { netClass } from './tradeList.js';

function sideHtml(title, cls, bottles, cash) {
  const items = bottles.map((b) => {
    const meta = [b.distillery, b.proof && `${b.proof} proof`, b.age, b.condition].filter(Boolean).join(' · ');
    return `<li>
      <div class="row between"><span>${esc(bottleLabel(b))}</span><span>${Number(b.value) ? money(bottleValue(b)) : '<span class="muted">—</span>'}</span></div>
      ${meta ? `<div class="muted small">${esc(meta)}</div>` : ''}
      ${b.notes ? `<div class="muted small">${esc(b.notes)}</div>` : ''}
    </li>`;
  });
  if (cash) items.push(`<li><div class="row between"><span>💵 Cash</span><span>${money(cash)}</span></div></li>`);
  return `<section class="card">
    <h3 class="${cls}">${title}</h3>
    ${items.length ? `<ul class="items">${items.join('')}</ul>` : '<p class="muted small">Nothing</p>'}
  </section>`;
}

function shipmentHtml(s, i, them) {
  return `<div class="ship">
    <div class="row between">
      <strong>${s.direction === 'out' ? `Me → ${esc(them)}` : `${esc(them)} → Me`}</strong>
      ${s.deliveredDate ? `<span class="chip s-complete">Delivered</span>` : `<span class="chip s-shipped">In transit</span>`}
    </div>
    <a class="tracking" href="${esc(trackingUrl(s.carrier, s.trackingNumber))}" target="_blank" rel="noopener">${esc(s.carrier || 'Track')} ${esc(s.trackingNumber)} ↗</a>
    <div class="muted small">${s.shipDate ? `Shipped ${fmtDate(s.shipDate)}` : ''}${s.deliveredDate ? ` · Delivered ${fmtDate(s.deliveredDate)}` : ''}</div>
    <div class="row gap small-btns">
      ${s.deliveredDate ? '' : `<button class="btn sm" data-deliver="${i}">Mark delivered</button>`}
      <button class="btn sm" data-copy="${i}">Copy #</button>
      <button class="btn sm danger-text" data-remove-ship="${i}">Remove</button>
    </div>
  </div>`;
}

export default async function tradeDetail(el, id) {
  const t = await get('trades', id);
  if (!t) {
    el.innerHTML = `${header('Not found', '', '#/trades')}<div class="empty"><p>That trade no longer exists.</p></div>`;
    return;
  }
  const [friend, myName] = await Promise.all([t.friendId ? get('friends', t.friendId) : null, getSetting('yourName', '')]);
  const them = friend?.name || t.friendName || 'Friend';
  const phone = friend?.phone?.trim();
  const tt = totals(t);
  t.shipments ||= [];
  const summary = tradeSummary(t, them, myName);
  const stepIdx = FLOW.indexOf(t.status);

  el.innerHTML = `${header(them, `<a class="btn sm" href="#/trade/${t.id}/edit">Edit</a>`, isHistory(t) ? '#/history' : '#/trades')}
  <div class="content">
    <section class="card">
      <div class="row between">
        <span class="muted">${fmtDate(t.tradeDate)}</span>
        <span>${t.archived ? '<span class="chip">Archived</span> ' : ''}<span class="chip ${statusClass(t.status)}">${esc(t.status)}</span></span>
      </div>
      <div class="stepper" role="group" aria-label="Status">
        ${FLOW.map((s, i) => `<button class="step ${stepIdx >= i ? 'done' : ''} ${s === t.status ? 'current' : ''}" data-status="${s}">${s}</button>`).join('')}
      </div>
      <button class="link small" data-status="${t.status === 'Cancelled' ? 'Proposed' : 'Cancelled'}">${t.status === 'Cancelled' ? 'Reopen trade' : 'Mark as cancelled'}</button>
    </section>

    ${sideHtml('I give', 'give', t.bottlesOut, t.cash?.direction === 'out' ? tt.cash : 0)}
    ${sideHtml('I get', 'get', t.bottlesIn, t.cash?.direction === 'in' ? tt.cash : 0)}

    <section class="card net-card">
      <div class="row between"><span>Value given</span><b>${money(tt.give)}</b></div>
      <div class="row between"><span>Value received</span><b>${money(tt.get)}</b></div>
      <div class="row between big-net"><span>Net for me</span><b class="net ${netClass(tt.net)}">${signed(tt.net)}</b></div>
    </section>

    <section class="card">
      <h3>Shipping &amp; tracking</h3>
      <div id="ships">${t.shipments.map((s, i) => shipmentHtml(s, i, them)).join('') || '<p class="muted small">No tracking numbers yet.</p>'}</div>
      <details class="ship-add" ${t.shipments.length ? '' : 'open'}>
        <summary>＋ Add tracking number</summary>
        <form id="ship-form" class="form" novalidate>
          <label>Tracking #<input name="trackingNumber" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"></label>
          <div class="grid2">
            <label>Direction
              <select name="direction"><option value="out">I’m sending</option><option value="in">They’re sending</option></select>
            </label>
            <label>Carrier
              <select name="carrier"><option value="">Auto-detect</option>${Object.keys(CARRIERS).map((c) => `<option>${c}</option>`).join('')}</select>
            </label>
          </div>
          <label>Ship date<input type="date" name="shipDate" value="${todayISO()}"></label>
          <button class="btn block">Add tracking</button>
        </form>
      </details>
    </section>

    ${t.notes ? `<section class="card"><h3>Notes</h3><p class="pre">${esc(t.notes)}</p></section>` : ''}

    <section class="actions">
      <button class="btn primary block" id="share">Share trade…</button>
      ${phone
        ? `<a class="btn block" href="${esc(smsHref(phone, summary))}">💬 Text ${esc(them)}</a>`
        : `<p class="muted small center">Add a mobile number for ${esc(them)} on the <a href="#/friends">Friends</a> tab to text them directly.</p>`}
      <button class="btn block" id="archive">${t.archived ? 'Unarchive (move back to Active)' : 'Archive (move to History)'}</button>
      <button class="btn danger block" id="delete">Delete trade</button>
    </section>
  </div>`;

  const save = async (msg) => {
    t.updatedAt = new Date().toISOString();
    await put('trades', t);
    if (msg) toast(msg);
    await tradeDetail(el, id);
  };

  const shipForm = el.querySelector('#ship-form');
  let carrierTouched = false;
  shipForm.carrier.addEventListener('change', () => { carrierTouched = true; });
  shipForm.trackingNumber.addEventListener('input', (e) => {
    if (!carrierTouched) shipForm.carrier.value = detectCarrier(e.target.value);
  });
  shipForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const number = cleanTracking(shipForm.trackingNumber.value);
    if (!number) return toast('Enter a tracking number');
    t.shipments.push({
      direction: shipForm.direction.value,
      carrier: shipForm.carrier.value || detectCarrier(number) || 'Other',
      trackingNumber: number,
      shipDate: shipForm.shipDate.value,
      deliveredDate: '',
    });
    if (FLOW.indexOf(t.status) < FLOW.indexOf('Shipped') && t.status !== 'Cancelled') t.status = 'Shipped';
    await save('Tracking added');
  });

  el.querySelector('.content').addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.closest('#ship-form')) return;
    const d = btn.dataset;

    if (d.status) {
      if (d.status === t.status) return;
      t.status = d.status;
      return save(`Marked ${d.status}`);
    }
    if (d.deliver) {
      t.shipments[+d.deliver].deliveredDate = todayISO();
      return save('Marked delivered');
    }
    if (d.copy) {
      try { await navigator.clipboard.writeText(t.shipments[+d.copy].trackingNumber); toast('Tracking number copied'); }
      catch { toast('Couldn’t copy'); }
      return;
    }
    if (d.removeShip) {
      if (!confirm('Remove this tracking number?')) return;
      t.shipments.splice(+d.removeShip, 1);
      return save('Tracking removed');
    }
    if (btn.id === 'share') return shareText(summary);
    if (btn.id === 'archive') {
      t.archived = !t.archived;
      return save(t.archived ? 'Moved to History' : 'Moved to Active');
    }
    if (btn.id === 'delete') {
      if (!confirm(`Delete this trade with ${them} permanently? This can’t be undone.`)) return;
      await del('trades', t.id);
      toast('Trade deleted');
      go(isHistory(t) ? '#/history' : '#/trades');
    }
  });
}
