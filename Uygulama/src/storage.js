/* IndexedDB persistent storage, blob dedup, multi-window guard, recovery history, and .aveloop backup */
const STORAGE = (() => {
  const DB_NAME = 'ave-loop-v1-db';
  const DB_VER = 1;
  const CHANNEL_NAME = 'ave-loop-v1-sync';
  const PING_KEY = 'ave-loop-v1-ping';
  const MAX_FILE_BYTES = 40 * 1024 * 1024;
  const MAX_RECOVERY = 3;

  const ownID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  let dbPromise = null;
  let knownWriteSeq = 0;
  let channel = null;
  let externalChangeHandler = null;

  // Pure-JS deterministic FNV-1a + length multi-lane digest fallback (fast for large WAVs on file://)
  function fastDigestHex(bytes) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    let h3 = 0x9e3779b9;
    let h4 = 0x85ebca6b;
    const len = bytes.length;
    const stride = len > 2000000 ? 4 : 1;
    for (let i = 0; i < len; i += stride) {
      const b = bytes[i];
      h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((b + i) & 255), 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ b, 0xc2b2ae35) >>> 0;
      h4 = (h4 + Math.imul(b + 17, 0x27d4eb2f)) >>> 0;
    }
    return [h1, h2, h3, h4, len >>> 0].map((n) => n.toString(16).padStart(8, '0')).join('');
  }

  async function hashBytes(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (globalThis.crypto && crypto.subtle && u8.byteLength <= 15 * 1024 * 1024) {
      try {
        const digest = await crypto.subtle.digest('SHA-256', u8);
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        // Fallback below when subtle crypto is unavailable on file://
      }
    }
    return `fnv_${fastDigestHex(u8)}`;
  }

  function checksumString(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0xcbf29ce4;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
  }

  function uint8ToBase64(bytes) {
    const chunk = 0x8000;
    const parts = [];
    for (let i = 0; i < bytes.length; i += chunk) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunk)));
    }
    return btoa(parts.join(''));
  }

  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('Bu tarayıcıda IndexedDB desteklenmiyor.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects');
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
        if (!db.objectStoreNames.contains('recovery')) db.createObjectStore('recovery');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Yerel veritabanı açılamadı.'));
    });
    return dbPromise;
  }

  function idbReq(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      tx.onerror = () => reject(tx.error || new Error('Transaction error'));
    });
  }

  function setupSync(onExternalChange) {
    externalChangeHandler = onExternalChange;
    try {
      if (typeof BroadcastChannel === 'function') {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.owner === ownID) return;
          if (msg.writeSeq > knownWriteSeq && externalChangeHandler) {
            externalChangeHandler(msg);
          }
        };
      }
    } catch {
      channel = null;
    }
    window.addEventListener('storage', (ev) => {
      if (ev.key !== PING_KEY || !ev.newValue) return;
      try {
        const msg = JSON.parse(ev.newValue);
        if (msg && msg.owner !== ownID && msg.writeSeq > knownWriteSeq && externalChangeHandler) {
          externalChangeHandler(msg);
        }
      } catch {}
    });
  }

  function broadcastWrite(writeSeq) {
    const payload = { owner: ownID, writeSeq, savedAt: Date.now() };
    try { channel?.postMessage(payload); } catch {}
    try { localStorage.setItem(PING_KEY, JSON.stringify(payload)); } catch {}
  }

  async function loadWorkspace() {
    const db = await openDB();
    const tx = db.transaction(['meta', 'projects', 'recovery'], 'readonly');
    const [head, ws, rec0, rec1, rec2] = await Promise.all([
      idbReq(tx.objectStore('meta').get('head')),
      idbReq(tx.objectStore('projects').get('workspace')),
      idbReq(tx.objectStore('recovery').get('prev-0')),
      idbReq(tx.objectStore('recovery').get('prev-1')),
      idbReq(tx.objectStore('recovery').get('prev-2'))
    ]);
    await txDone(tx);
    if (head && Number.isInteger(head.writeSeq)) {
      knownWriteSeq = head.writeSeq;
    } else {
      knownWriteSeq = 0;
    }
    const recovery = [rec0, rec1, rec2].filter(Boolean);
    return { head: head || null, workspace: ws || null, recovery };
  }

  async function commitWorkspace({ docs, meta }) {
    const db = await openDB();
    return new Promise((resolve) => {
      let stale = false;
      let nextSeq = knownWriteSeq + 1;
      let errObj = null;

      const tx = db.transaction(['meta', 'projects', 'recovery'], 'readwrite');
      const metaStore = tx.objectStore('meta');
      const projStore = tx.objectStore('projects');
      const recStore = tx.objectStore('recovery');

      const headReq = metaStore.get('head');
      headReq.onsuccess = () => {
        const curHead = headReq.result;
        if (curHead && curHead.writeSeq !== knownWriteSeq && curHead.owner !== ownID) {
          stale = true;
          try { tx.abort(); } catch {}
          return;
        }
        nextSeq = (curHead?.writeSeq || knownWriteSeq || 0) + 1;

        const prevProjReq = projStore.get('workspace');
        prevProjReq.onsuccess = () => {
          const prevProj = prevProjReq.result;
          // Rotate recovery snapshot only if previous workspace exists and has docs
          if (prevProj && Array.isArray(prevProj.docs) && prevProj.docs.length > 0 && curHead) {
            const r0Req = recStore.get('prev-0');
            const r1Req = recStore.get('prev-1');
            r0Req.onsuccess = () => {
              const r0 = r0Req.result;
              r1Req.onsuccess = () => {
                const r1 = r1Req.result;
                if (r1) recStore.put(r1, 'prev-2');
                if (r0) recStore.put(r0, 'prev-1');
                const activeDoc = prevProj.docs[curHead.current] || prevProj.docs[0];
                recStore.put({
                  savedAt: curHead.savedAt || Date.now(),
                  writeSeq: curHead.writeSeq || 0,
                  activeName: activeDoc?.name || 'Çalışma',
                  docCount: prevProj.docs.length,
                  docs: prevProj.docs
                }, 'prev-0');
              };
            };
          }
          const newHead = {
            ...meta,
            writeSeq: nextSeq,
            owner: ownID,
            savedAt: Date.now()
          };
          projStore.put({ schemaVersion: 1, docs }, 'workspace');
          metaStore.put(newHead, 'head');
        };
      };

      tx.oncomplete = () => {
        knownWriteSeq = nextSeq;
        broadcastWrite(nextSeq);
        resolve({ ok: true, writeSeq: nextSeq, savedAt: Date.now() });
      };
      tx.onabort = () => {
        if (stale) {
          resolve({ ok: false, reason: 'stale', message: 'Başka bir pencerede daha yeni bir kayıt yapıldı. Üzerine yazmamak için bu sekmenin kaydı durduruldu.' });
          return;
        }
        const e = errObj || tx.error;
        const isQuota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
        resolve({
          ok: false,
          reason: isQuota ? 'quota' : 'error',
          message: isQuota
            ? 'Depolama alanı doldu. Önceki sağlam kayıt korundu; son değişiklikler bu oturumda kaldı.'
            : 'Yerel kayıt onaylanmadı. Önceki sağlam kayıt korundu.'
        });
      };
      tx.onerror = () => { errObj = tx.error; };
    });
  }

  async function putBlob(arrayBuffer, name, mime) {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    if (bytes.byteLength > MAX_FILE_BYTES) {
      throw new Error('Bu sürümde en fazla 40 MB büyüklüğünde ses dosyası seçilebilir.');
    }
    const blobId = await hashBytes(bytes);
    const db = await openDB();
    const tx = db.transaction(['blobs'], 'readwrite');
    const store = tx.objectStore('blobs');
    const existing = await idbReq(store.get(blobId));
    if (!existing) {
      store.put({
        blobId,
        name: String(name || 'ses'),
        mime: String(mime || 'audio/wav'),
        bytes,
        size: bytes.byteLength,
        createdAt: Date.now()
      }, blobId);
    }
    await txDone(tx);
    return { blobId, size: bytes.byteLength, deduplicated: !!existing };
  }

  async function getBlob(blobId) {
    if (!blobId) return null;
    const db = await openDB();
    const tx = db.transaction(['blobs'], 'readonly');
    const rec = await idbReq(tx.objectStore('blobs').get(blobId));
    await txDone(tx);
    return rec || null;
  }

  async function getStorageStats() {
    const db = await openDB();
    const tx = db.transaction(['blobs', 'recovery'], 'readonly');
    const allBlobs = await idbReq(tx.objectStore('blobs').getAll());
    const allRecs = await idbReq(tx.objectStore('recovery').getAll());
    await txDone(tx);
    const totalBytes = allBlobs.reduce((s, b) => s + (b.size || b.bytes?.byteLength || 0), 0);
    return {
      blobCount: allBlobs.length,
      totalBytes,
      recoveryCount: allRecs.length,
      blobIds: allBlobs.map((b) => b.blobId)
    };
  }

  async function listRecovery() {
    const db = await openDB();
    const tx = db.transaction(['recovery'], 'readonly');
    const keys = ['prev-0', 'prev-1', 'prev-2'];
    const items = [];
    for (const k of keys) {
      const r = await idbReq(tx.objectStore('recovery').get(k));
      if (r) items.push({ slot: k, ...r });
    }
    await txDone(tx);
    return items;
  }

  async function exportProjectBackup(doc) {
    const cleanDoc = DATA.normalizeDoc(doc);
    cleanDoc.last = null;
    const blobIds = new Set();
    Object.values(cleanDoc.clips || {}).forEach((c) => {
      if (c && typeof c.blobId === 'string') blobIds.add(c.blobId);
    });
    const blobsObj = {};
    const manifestParts = [];
    const sortedIds = [...blobIds].sort();
    for (const id of sortedIds) {
      const rec = await getBlob(id);
      if (!rec) continue;
      const bytes = rec.bytes instanceof Uint8Array ? rec.bytes : new Uint8Array(rec.bytes);
      blobsObj[id] = {
        name: rec.name,
        mime: rec.mime,
        size: bytes.byteLength,
        base64: uint8ToBase64(bytes)
      };
      manifestParts.push(`${id}:${bytes.byteLength}`);
    }
    const core = {
      format: 'ave-loop-backup',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project: cleanDoc,
      blobManifest: manifestParts
    };
    const checksum = checksumString(JSON.stringify(core));
    return JSON.stringify({ ...core, checksum, blobs: blobsObj });
  }

  async function importProjectBackup(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('Yedek dosyası okunamadı (geçersiz JSON biçimi). Mevcut çalışmaların korundu.');
    }
    if (!parsed || parsed.format !== 'ave-loop-backup' || parsed.schemaVersion !== 1 || !parsed.project || typeof parsed.checksum !== 'string') {
      throw new Error('Yedek dosyası bozuk veya desteklenmeyen bir sürümde. Mevcut çalışmaların korundu.');
    }
    const core = {
      format: parsed.format,
      schemaVersion: parsed.schemaVersion,
      exportedAt: parsed.exportedAt,
      project: parsed.project,
      blobManifest: parsed.blobManifest
    };
    const expected = checksumString(JSON.stringify(core));
    if (expected !== parsed.checksum) {
      throw new Error('Yedek dosyası bütünlük kontrolünden geçemedi (bozulmuş olabilir). Mevcut çalışmaların korundu.');
    }
    if (!parsed.blobs || typeof parsed.blobs !== 'object') {
      throw new Error('Yedek dosyasının ses bölümü eksik. Mevcut çalışmaların korundu.');
    }
    // Validate & decode all blobs before writing anything
    const decoded = [];
    for (const [id, info] of Object.entries(parsed.blobs)) {
      if (!info || typeof info.base64 !== 'string') {
        throw new Error('Yedek içindeki bir ses kaydı bozuk. Mevcut çalışmaların korundu.');
      }
      let bytes;
      try {
        bytes = base64ToUint8(info.base64);
      } catch {
        throw new Error('Yedek içindeki bir ses kaydı çözülemedi. Mevcut çalışmaların korundu.');
      }
      if (Number.isInteger(info.size) && bytes.byteLength !== info.size) {
        throw new Error('Yedek içindeki bir ses dosyasının boyutu eşleşmedi. Mevcut çalışmaların korundu.');
      }
      decoded.push({ id, name: info.name || 'ses', mime: info.mime || 'audio/wav', bytes });
    }
    const db = await openDB();
    const tx = db.transaction(['blobs'], 'readwrite');
    const store = tx.objectStore('blobs');
    for (const item of decoded) {
      const existing = await idbReq(store.get(item.id));
      if (!existing) {
        store.put({
          blobId: item.id,
          name: item.name,
          mime: item.mime,
          bytes: item.bytes,
          size: item.bytes.byteLength,
          createdAt: Date.now()
        }, item.id);
      }
    }
    await txDone(tx);
    const restored = DATA.normalizeDoc(parsed.project);
    restored.id = DATA.uid('doc');
    restored.closed = false;
    restored.last = null;
    restored.updatedAt = Date.now();
    return { doc: restored, blobCount: decoded.length };
  }

  return {
    MAX_FILE_BYTES,
    MAX_RECOVERY,
    ownID,
    getKnownWriteSeq: () => knownWriteSeq,
    setupSync,
    openDB,
    loadWorkspace,
    commitWorkspace,
    putBlob,
    getBlob,
    getStorageStats,
    listRecovery,
    exportProjectBackup,
    importProjectBackup,
    hashBytes
  };
})();
