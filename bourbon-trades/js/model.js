import { uid, todayISO } from './util.js';

export const FLOW = ['Proposed', 'Agreed', 'Shipped', 'Received', 'Complete'];
export const STATUSES = [...FLOW, 'Cancelled'];
export const SIZES = ['750ml', '1L', '1.75L', '700ml', '375ml', '200ml', '50ml'];

export const newBottle = () => ({
  name: '', distillery: '', size: '750ml', proof: '', age: '', condition: '', value: '', quantity: 1, notes: '',
});

export function newTrade(friendId = '') {
  const now = new Date().toISOString();
  return {
    id: uid(),
    friendId,
    friendName: '',
    tradeDate: todayISO(),
    status: 'Proposed',
    bottlesOut: [], // what I give
    bottlesIn: [],  // what I get
    cash: { amount: '', direction: 'out' }, // out = I pay, in = they pay me
    notes: '',
    shipments: [],
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export const qty = (b) => Math.max(1, Math.floor(Number(b.quantity) || 1));
export const bottleValue = (b) => (Number(b.value) || 0) * qty(b);
export const bottleCount = (list = []) => list.reduce((n, b) => n + qty(b), 0);
const sum = (list = []) => list.reduce((n, b) => n + bottleValue(b), 0);

/** Values from my point of view. net > 0 means I came out ahead. */
export function totals(t) {
  const out = sum(t.bottlesOut);
  const inn = sum(t.bottlesIn);
  const cash = Number(t.cash?.amount) || 0;
  const give = out + (t.cash?.direction === 'out' ? cash : 0);
  const get = inn + (t.cash?.direction === 'in' ? cash : 0);
  return { out, inn, cash, give, get, net: get - give };
}

export const isHistory = (t) => t.archived || t.status === 'Complete' || t.status === 'Cancelled';

export const friendName = (t, friendsById) => friendsById.get(t.friendId)?.name || t.friendName || 'Unknown';

export const statusClass = (s) => 's-' + String(s).toLowerCase();

export const bottleLabel = (b) => [b.name, b.size && b.size !== '750ml' ? b.size : '', qty(b) > 1 ? `×${qty(b)}` : '']
  .filter(Boolean).join(' ');
