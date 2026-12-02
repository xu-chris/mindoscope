/**
 * Local Mind Map storage — the browser-side replacement for upload.php/delete.php.
 *
 * Mind Maps never leave the machine. They live in IndexedDB, which (unlike
 * localStorage) comfortably holds multi-megabyte files and stores them without the
 * UTF-16 doubling. Browsers that block IndexedDB fall back to localStorage, which is
 * enough for small maps.
 *
 * A record is `{id, name, nodes, createdAt, updatedAt, bytes, tree}`, where `bytes` is
 * the file exactly as it arrived, so "Download" hands back the same bytes whatever
 * encoding the file used.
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
    const stored = record.bytes
      ? { ...record, bytes: toBase64(record.bytes) }
      : { ...record };

    window.localStorage.setItem(FALLBACK_PREFIX + record.id, JSON.stringify(stored));

    return record;
  },
  get(id) {
    const raw = window.localStorage.getItem(FALLBACK_PREFIX + id);

    if (!raw) {
      return undefined;
    }

    const stored = JSON.parse(raw);

    // Leave the field absent for records written before the bytes were kept, so
    // the download falls through to the text they do hold.
    return stored.bytes
      ? { ...stored, bytes: fromBase64(stored.bytes) }
      : stored;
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

/**
 * JSON cannot carry a byte array, so the localStorage mirror keeps it as base64.
 * IndexedDB stores the bytes as they are and needs none of this.
 */
function toBase64(bytes) {
  let binary = '';

  // Chunked: spreading a multi-megabyte array into one call overflows the stack.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }

  return window.btoa(binary);
}

/** Reads back what `toBase64` wrote. */
function fromBase64(text) {
  const binary = window.atob(text);

  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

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

/**
 * The fallback id for pages served without a secure context.
 *
 * Two independently seeded FNV-1a passes, concatenated to 64 bits — the same width
 * the SHA-256 path is truncated to. A single 32-bit hash would start colliding
 * across a few tens of thousands of Mind Maps, and a collision here means one
 * silently replacing another.
 */
function simpleHash(text) {
  let a = 0x811c9dc5;
  let b = 0xcbf29ce4;

  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);

    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b ^ (code + i), 0x85ebca6b) >>> 0;
  }

  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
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
