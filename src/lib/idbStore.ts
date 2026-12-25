import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { TrackerStoreData } from '../types/tracker';

interface PendingMutation {
  id: string;
  op: 'upsert_store';
  updatedAt: string;
}

interface TrackerDB extends DBSchema {
  kv: {
    key: string;
    value: TrackerStoreData | boolean;
  };
  outbox: {
    key: string;
    value: PendingMutation;
  };
}

const DB_NAME = 'command-bay-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TrackerDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<TrackerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function getStorageKey(userId: string | null): string {
  return userId ? `store:${userId}` : 'store:local';
}

export async function loadStoreLocal(userId: string | null): Promise<TrackerStoreData | null> {
  try {
    const db = await getDb();
    const data = await db.get('kv', getStorageKey(userId));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

export async function loadNotifPromptDismissed(userId: string): Promise<boolean> {
  try {
    const db = await getDb();
    const val = await db.get('kv', `notif_dismiss:${userId}`);
    return val === true;
  } catch {
    return false;
  }
}

export async function saveNotifPromptDismissed(userId: string): Promise<void> {
  try {
    const db = await getDb();
    await db.put('kv', true, `notif_dismiss:${userId}`);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function saveStoreLocal(userId: string | null, data: TrackerStoreData): Promise<void> {
  try {
    const db = await getDb();
    await db.put('kv', data, getStorageKey(userId));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function enqueueOutboxSync(userId: string): Promise<void> {
  try {
    const db = await getDb();
    await db.put('outbox', {
      id: `sync:${userId}`,
      op: 'upsert_store',
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Ignore
  }
}

export async function clearOutboxSync(userId: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete('outbox', `sync:${userId}`);
  } catch {
    // Ignore
  }
}

export async function hasOutboxPending(userId: string): Promise<boolean> {
  try {
    const db = await getDb();
    const row = await db.get('outbox', `sync:${userId}`);
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function clearAllLocalData(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear('kv');
    await db.clear('outbox');
  } catch {
    // Ignore storage cleanup errors
  }
}
