/* IndexedDB persistence for AVE Loop Serbest V2: state, custom keyboard layouts, and audio blobs */
const STORAGE_SERBEST = (() => {
  const DB_NAME = 'ave-serbest-v1-db';
  const DB_VER = 2;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('IndexedDB desteklenmiyor'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
        if (!db.objectStoreNames.contains('layouts')) db.createObjectStore('layouts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('perfLogs')) db.createObjectStore('perfLogs', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const txP = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

  async function saveState(obj) {
    const db = await openDB();
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put(obj, 'current');
    await txP(tx);
  }

  async function loadState() {
    const db = await openDB();
    const tx = db.transaction('state', 'readonly');
    const res = await reqP(tx.objectStore('state').get('current'));
    await txP(tx);
    return res || null;
  }

  async function saveLayout(layout) {
    const db = await openDB();
    const tx = db.transaction('layouts', 'readwrite');
    tx.objectStore('layouts').put(layout);
    await txP(tx);
  }

  async function listLayouts() {
    const db = await openDB();
    const tx = db.transaction('layouts', 'readonly');
    const res = await reqP(tx.objectStore('layouts').getAll());
    await txP(tx);
    return (res || []).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
  }

  async function deleteLayout(id) {
    const db = await openDB();
    const tx = db.transaction('layouts', 'readwrite');
    tx.objectStore('layouts').delete(id);
    await txP(tx);
  }

  async function putBlob(id, bytes, name, mime) {
    const db = await openDB();
    const tx = db.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').put({ id, bytes: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), name, mime, createdAt: Date.now() });
    await txP(tx);
  }

  async function getBlob(id) {
    const db = await openDB();
    const tx = db.transaction('blobs', 'readonly');
    const res = await reqP(tx.objectStore('blobs').get(id));
    await txP(tx);
    return res || null;
  }

  async function listBlobs() {
    const db = await openDB();
    const tx = db.transaction('blobs', 'readonly');
    const res = await reqP(tx.objectStore('blobs').getAll());
    await txP(tx);
    return res || [];
  }

  async function savePerfLog(log) {
    const db = await openDB();
    const tx = db.transaction('perfLogs', 'readwrite');
    tx.objectStore('perfLogs').put(log);
    await txP(tx);
  }

  async function listPerfLogs() {
    const db = await openDB();
    const tx = db.transaction('perfLogs', 'readonly');
    const res = await reqP(tx.objectStore('perfLogs').getAll());
    await txP(tx);
    return (res || []).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  async function deletePerfLog(id) {
    const db = await openDB();
    const tx = db.transaction('perfLogs', 'readwrite');
    tx.objectStore('perfLogs').delete(id);
    await txP(tx);
  }

  return {
    saveState, loadState,
    saveLayout, listLayouts, deleteLayout,
    putBlob, getBlob, listBlobs,
    savePerfLog, listPerfLogs, deletePerfLog
  };
})();
