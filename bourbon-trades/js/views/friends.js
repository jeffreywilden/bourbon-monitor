import { getAll, put, del } from '../db.js';
import { esc, signed, uid, toast, header, byName } from '../util.js';
import { totals } from '../model.js';
import { netClass } from './tradeList.js';

export default async function friends(el) {
  const [friendsArr, trades] = await Promise.all([getAll('friends'), getAll('trades')]);
  friendsArr.sort(byName);

  const stats = new Map();
  for (const t of trades) {
    const s = stats.get(t.friendId) || { count: 0, net: 0 };
    s.count += 1;
    if (t.status !== 'Cancelled') s.net += totals(t).net;
    stats.set(t.friendId, s);
  }

  const friendCard = (f) => {
    const s = stats.get(f.id) || { count: 0, net: 0 };
    return `<div class="card friend" data-id="${f.id}">
      <div class="row between">
        <strong>${esc(f.name)}</strong>
        <span class="net ${netClass(s.net)}" title="Net value across trades">${s.count ? signed(s.net) : ''}</span>
      </div>
      <div class="muted small">${f.phone ? `<a href="tel:${esc(f.phone.replace(/[^\d+]/g, ''))}">${esc(f.phone)}</a> · ` : 'No number · '}${s.count} trade${s.count === 1 ? '' : 's'}</div>
      ${f.notes ? `<div class="muted small">${esc(f.notes)}</div>` : ''}
      <div class="row gap small-btns">
        <a class="btn sm primary" href="#/trade/new/${f.id}">New trade</a>
        <button class="btn sm" data-edit>Edit</button>
        <button class="btn sm danger-text" data-delete>Delete</button>
      </div>
      <form class="form edit-friend" hidden novalidate>
        <label>Name<input name="fname" value="${esc(f.name)}" autocapitalize="words"></label>
        <label>Mobile #<input name="phone" type="tel" inputmode="tel" value="${esc(f.phone)}"></label>
        <label>Notes<input name="notes" value="${esc(f.notes)}" placeholder="Shipping address, preferences…"></label>
        <div class="row gap"><button class="btn primary sm">Save</button><button type="button" class="btn sm" data-cancel>Cancel</button></div>
      </form>
    </div>`;
  };

  el.innerHTML = `${header('Friends')}
  <div class="content">
    <form id="add-friend" class="card form" novalidate>
      <h3>Add a friend</h3>
      <div class="grid2">
        <label>Name<input name="fname" autocomplete="off" autocapitalize="words"></label>
        <label>Mobile #<input name="phone" type="tel" inputmode="tel" autocomplete="off"></label>
      </div>
      <button class="btn primary block">Add friend</button>
    </form>
    <div class="list">${friendsArr.map(friendCard).join('') || '<p class="muted center pad">No friends added yet.</p>'}</div>
    ${friendsArr.length ? '<p class="muted small pad">Net = value you received minus value you gave, across all of that friend’s trades (cancelled ones excluded).</p>' : ''}
  </div>`;

  const content = el.querySelector('.content');

  content.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.fname.value.trim();
    if (!name) { form.fname.focus(); return toast('Enter a name'); }
    if (form.id === 'add-friend') {
      await put('friends', { id: uid(), name, phone: form.phone.value.trim(), notes: '', createdAt: new Date().toISOString() });
      toast(`${name} added`);
    } else {
      const f = friendsArr.find((x) => x.id === form.closest('.friend').dataset.id);
      await put('friends', { ...f, name, phone: form.phone.value.trim(), notes: form.notes.value.trim() });
      toast('Saved');
    }
    await friends(el);
  });

  content.addEventListener('click', async (e) => {
    const card = e.target.closest('.friend');
    if (!card) return;
    const editForm = card.querySelector('.edit-friend');
    if (e.target.closest('[data-edit]')) { editForm.hidden = false; editForm.fname.focus(); }
    if (e.target.closest('[data-cancel]')) editForm.hidden = true;
    if (e.target.closest('[data-delete]')) {
      const f = friendsArr.find((x) => x.id === card.dataset.id);
      const n = stats.get(f.id)?.count || 0;
      const msg = n
        ? `Delete ${f.name}? Their ${n} trade${n === 1 ? '' : 's'} will be kept and still show their name.`
        : `Delete ${f.name}?`;
      if (!confirm(msg)) return;
      await del('friends', f.id);
      toast(`${f.name} deleted`);
      await friends(el);
    }
  });
}
