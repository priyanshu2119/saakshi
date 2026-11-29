/**
 * IndexedDB mirror for captured clips.
 *
 * This is a durability convenience, not the evidence chain. The sealed bytes are
 * whatever the recorder produced; this store only stops a page reload from
 * destroying a clip before it has been sealed.
 */

import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'saakshi';
const DB_VERSION = 1;
const STORE = 'clips';

export interface ClipMeta {
  mimeType: string;
  extension: string;
  durationMs: number;
  savedAt?: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) {
          database.createObjectStore(STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function putClip(key: string, blob: Blob, meta: ClipMeta): Promise<void> {
  const handle = db();
  if (!handle) return;
  const database = await handle;
  await database.put(STORE, { blob, ...meta, savedAt: new Date().toISOString() }, key);
}

export async function getClip(key: string): Promise<{ blob: Blob; meta: ClipMeta } | undefined> {
  const handle = db();
  if (!handle) return undefined;
  const database = await handle;
  const record = await database.get(STORE, key);
  if (!record) return undefined;
  return { blob: record.blob as Blob, meta: record as ClipMeta };
}

export async function deleteAllClips(): Promise<void> {
  const handle = db();
  if (!handle) return;
  const database = await handle;
  await database.clear(STORE);
}

/**
 * Ask the browser to make this origin's storage persistent.
 *
 * IndexedDB is best-effort by default, and browsers are documented to evict it
 * alongside the Cache API when the device comes under storage pressure. For a
 * consent record that is a data-loss risk worth closing. Chrome and Safari
 * decide without prompting, based on how the person has interacted with the site
 * before, so a refusal is normal and must not break anything.
 */
export type PersistenceState = 'granted' | 'denied' | 'unsupported';

export async function requestPersistentStorage(): Promise<PersistenceState> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return 'unsupported';
  }
  try {
    if (await navigator.storage.persisted()) return 'granted';
    return (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}