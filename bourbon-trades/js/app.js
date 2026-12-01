import { requestPersist } from './db.js';
import { esc } from './util.js';
import tradeList from './views/tradeList.js';
import tradeEdit from './views/tradeEdit.js';
import tradeDetail from './views/tradeDetail.js';
import history from './views/history.js';
import friends from './views/friends.js';
import settings from './views/settings.js';

const ID = '([\\w-]+)';
const routes = [
  [/^#\/trades$/, tradeList],
  [/^#\/trade\/new$/, (el) => tradeEdit(el, null)],
  [new RegExp(`^#/trade/new/${ID}$`), (el, friendId) => tradeEdit(el, null, friendId)],
  [new RegExp(`^#/trade/${ID}/edit$`), (el, id) => tradeEdit(el, id)],
  [new RegExp(`^#/trade/${ID}$`), tradeDetail],
  [/^#\/history$/, history],
  [/^#\/friends$/, friends],
  [/^#\/settings$/, settings],
];

const TAB_FOR = { trades: 'trades', trade: 'trades', history: 'history', friends: 'friends', settings: 'settings' };
const app = document.getElementById('app');
let renderToken = 0;

async function render() {
  const hash = location.hash || '#/trades';
  let view, params;
  for (const [re, fn] of routes) {
    const m = hash.match(re);
    if (m) { view = fn; params = m.slice(1); break; }
  }
  if (!view) { location.replace('#/trades'); return; }

  const tab = TAB_FOR[hash.split('/')[1]];
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));

  const token = ++renderToken;
  const el = document.createElement('div');
  el.className = 'view';
  try {
    await view(el, ...params);
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="empty"><p>Something went wrong.</p><pre class="small">${esc(e.message)}</pre></div>`;
  }
  if (token !== renderToken) return; // a newer navigation won
  app.replaceChildren(el);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
render();
requestPersist();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker not registered', e));
}
