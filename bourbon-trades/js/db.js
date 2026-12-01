// Small IndexedDB wrapper. All data lives on this device only.
const DB_NAME = 'bourbon-trades';
const VERSION = 1;
export const STORES = ['friends', 'trades', 'settings'];

let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('friends')) db.createObjectStore('friends', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('trades')) db.createObjectStore('trades', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(storeNames, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    let result;
    const out = fn(tx);
    if (out && 'onsuccess' in out) out.onsuccess = () => { result = out.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const get = (store, id) => run(store, 'readonly', (tx) => tx.objectStore(store).get(id));
export const getAll = (store) => run(store, 'readonly', (tx) => tx.objectStore(store).getAll());
export const put = (store, value) => run(store, 'readwrite', (tx) => tx.objectStore(store).put(value));
export const del = (store, id) => run(store, 'readwrite', (tx) => tx.objectStore(store).delete(id));

export async function getSetting(key, fallback) {
  const row = await get('settings', key);
  return row ? row.value : fallback;
}
export const setSetting = (key, value) => put('settings', { key, value });

/** Delete several trades in one transaction. */
export const deleteTrades = (ids) =>
  run('trades', 'readwrite', (tx) => { const s = tx.objectStore('trades'); ids.forEach((id) => s.delete(id)); });

/** Erase everything. */
export const clearAll = () =>
  run(STORES, 'readwrite', (tx) => { STORES.forEach((s) => tx.objectStore(s).clear()); });

/** Add or overwrite records (by id) from a backup, all-or-nothing. */
export const mergeAll = ({ friends = [], trades = [], settings = [] }) =>
  run(STORES, 'readwrite', (tx) => {
    friends.forEach((f) => tx.objectStore('friends').put(f));
    trades.forEach((t) => tx.objectStore('trades').put(t));
    settings.forEach((s) => tx.objectStore('settings').put(s));
  });

/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersist() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      return await navigator.storage.persist();
    }
    return await navigator.storage?.persisted?.();
  } catch {
    return false;
  }
}
