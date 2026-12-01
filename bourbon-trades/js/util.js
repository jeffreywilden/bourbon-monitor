export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const moneyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
export const money = (n) => moneyFmt.format(Number(n) || 0);

/** "+$50", "−$50" or "Even" — from my point of view. */
export function signed(n) {
  n = Number(n) || 0;
  if (Math.abs(n) < 0.005) return 'Even';
  return (n > 0 ? '+' : '−') + money(Math.abs(n));
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(iso + 'T00:00:00') : new Date(iso);
  return isNaN(d) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.setAttribute('role', 'status');
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2400);
}

export const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandalone = () =>
  navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

export const go = (hash) => { location.hash = hash; };

export function header(title, right = '', back = '') {
  return `<header class="topbar">
    <div class="tb-left">${back ? `<a class="back" href="${back}">‹ Back</a>` : ''}</div>
    <h1>${esc(title)}</h1>
    <div class="tb-right">${right}</div>
  </header>`;
}

export const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
