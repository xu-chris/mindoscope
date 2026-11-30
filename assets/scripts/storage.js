/**
 * Local Mind Map storage — the browser-side replacement for upload.php/delete.php.
 *
 * Mind Maps never leave the machine. They live in IndexedDB, which (unlike
 * localStorage) comfortably holds multi-megabyte files and stores them without the
 * UTF-16 doubling. Browsers that block IndexedDB fall back to localStorage, which is
 * enough for small maps.
 *
 * A record is `{id, name, nodes, createdAt, updatedAt, xml, tree}`, where `xml` is the
 * untouched file so "Download" can hand back exactly what was dropped in.
 */

const DB_NAME = 'mind-o-scope';
const DB_VERSION = 1;
const STORE = 'mindmaps';
const FALLBACK_PREFIX = 'mind-o-scope:map:';

/** Opens (and on first run creates) the database. */
function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window) || window.indexedDB === null) {
      reject(new Error('IndexedDB unavailable'));

      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB blocked'));
    request.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}

/** Wraps a single transaction so callers can just await the result. */
function transact(db, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));

    tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'));
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve(request ? request.result : undefined);
  });
}

/**
 * localStorage mirror of the same API, used when IndexedDB is not available
 * (private windows in some browsers, pages opened straight from the filesystem).
 */
const fallback = {
  put(record) {
    window.localStorage.setItem(FALLBACK_PREFIX + record.id, JSON.stringify(record));

    return record;
  },
  get(id) {
    const raw = window.localStorage.getItem(FALLBACK_PREFIX + id);

    return raw ? JSON.parse(raw) : undefined;
  },
  remove(id) {
    window.localStorage.removeItem(FALLBACK_PREFIX + id);
  },
  all() {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(FALLBACK_PREFIX))
      .map((key) => JSON.parse(window.localStorage.getItem(key)));
  },
};

let dbPromise = null;

/** Resolves to the open database, or to `null` once we know we have to fall back. */
function database() {
  if (dbPromise === null) {
    dbPromise = openDatabase().catch(() => null);
  }

  return dbPromise;
}

/**
 * Stores a Mind Map, overwriting any record with the same id.
 *
 * @param  {Object}  record The Mind Map record
 * @return {Promise<Object>} The stored record
 */
export async function saveMindmap(record) {
  const db = await database();

  if (!db) {
    return fallback.put(record);
  }

  await transact(db, 'readwrite', (store) => store.put(record));

  return record;
}

/**
 * Loads a single Mind Map.
 *
 * @param  {String} id The Mind Map id
 * @return {Promise<Object|undefined>} The record, or undefined when unknown
 */
export async function loadMindmap(id) {
  const db = await database();

  if (!db) {
    return fallback.get(id);
  }

  return transact(db, 'readonly', (store) => store.get(id));
}

/**
 * Deletes a Mind Map.
 *
 * @param  {String} id The Mind Map id
 * @return {Promise<void>}
 */
export async function deleteMindmap(id) {
  const db = await database();

  if (!db) {
    fallback.remove(id);

    return;
  }

  await transact(db, 'readwrite', (store) => store.delete(id));
}

/**
 * Lists every stored Mind Map, most recently opened first. The heavy `xml` and
 * `tree` fields are dropped so the library list stays cheap to render.
 *
 * @return {Promise<Array<Object>>} The summaries
 */
export async function listMindmaps() {
  const db = await database();
  const records = db
    ? await transact(db, 'readonly', (store) => store.getAll())
    : fallback.all();

  return records
    .map(({ id, name, nodes, createdAt, updatedAt }) => ({
      id,
      name,
      nodes,
      createdAt,
      updatedAt,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Bumps the "last opened" timestamp so the library list stays in a useful order.
 *
 * @param  {String} id The Mind Map id
 * @return {Promise<void>}
 */
export async function touchMindmap(id) {
  const record = await loadMindmap(id);

  if (record) {
    await saveMindmap({ ...record, updatedAt: Date.now() });
  }
}

/** djb2, the fallback for pages served without a secure context. */
function simpleHash(text) {
  let hash = 5381;

  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
}

/**
 * Derives the id of a Mind Map from its contents, so re-opening the same file
 * reuses the same record and the same permalink — exactly what the old md5 hash did.
 *
 * SubtleCrypto needs a secure context (https or localhost); elsewhere we fall back
 * to a plain string hash, which is fine because this is an identifier, not a secret.
 *
 * @param  {String} text The file contents
 * @return {Promise<String>} A short hex id
 */
export async function contentId(text) {
  if (!window.crypto?.subtle) {
    return simpleHash(text);
  }

  try {
    const bytes = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);

    return Array.from(new Uint8Array(digest))
      .slice(0, 8)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return simpleHash(text);
  }
}

/**
 * Reports how much of the browser's storage quota is in use, when the browser
 * supports the Storage API.
 *
 * @return {Promise<{usage: Number, quota: Number}|null>} The estimate, or null
 */
export async function storageEstimate() {
  if (!navigator.storage?.estimate) {
    return null;
  }

  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();

    return { usage, quota };
  } catch {
    return null;
  }
}
