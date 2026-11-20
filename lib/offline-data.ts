import type { Checkin, Habit, HabitData } from './habits';

export type Change =
  | { id: string; kind: 'create'; habit: Habit }
  | { id: string; kind: 'update'; habitId: string; fields: Partial<Habit> }
  | { id: string; kind: 'remove'; habitId: string }
  | { id: string; kind: 'progress'; habitId: string; day: string; entry: Checkin | null };

export type AccountCache = {
  sessionKey: string;
  snapshot: HabitData;
  pending: Change[];
};
export const EMPTY_DATA: HabitData = { habits: [], checkins: [] };

export function applyChange(data: HabitData, change: Change): HabitData {
  switch (change.kind) {
    case 'create':
      return data.habits.some(h => h.id === change.habit.id)
        ? data
        : { ...data, habits: [...data.habits, change.habit] };
    case 'update':
      return { ...data, habits: data.habits.map(h => h.id === change.habitId ? { ...h, ...change.fields } : h) };
    case 'remove':
      return {
        habits: data.habits.filter(h => h.id !== change.habitId),
        checkins: data.checkins.filter(c => c.habit_id !== change.habitId),
      };
    case 'progress': {
      const checkins = data.checkins.filter(c => c.habit_id !== change.habitId || c.completed_on !== change.day);
      return { ...data, checkins: change.entry ? [...checkins, change.entry] : checkins };
    }
  }
}

export function cacheView(cache: AccountCache) {
  return cache.pending.reduce(applyChange, cache.snapshot);
}

let database: Promise<IDBDatabase> | undefined;
function openCache() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open('ritmo-offline', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('accounts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  database.catch(() => { database = undefined; });
  return database;
}

export async function readCache(owner: string): Promise<AccountCache | undefined> {
  const db = await openCache();
  return new Promise((resolve, reject) => {
    const request = db.transaction('accounts').objectStore('accounts').get(owner);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Update the snapshot and queue together. IndexedDB serializes writes from open tabs.
export async function writeCache(owner: string, update: (old?: AccountCache) => AccountCache | undefined) {
  const db = await openCache();
  return new Promise<AccountCache | undefined>((resolve, reject) => {
    const transaction = db.transaction('accounts', 'readwrite');
    const records = transaction.objectStore('accounts');
    const request = records.get(owner);
    let result: AccountCache | undefined;
    request.onsuccess = () => {
      try {
        result = update(request.result);
        if (result) records.put(result, owner);
        else records.delete(owner);
      } catch {
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error ?? new Error('Local save interrupted'));
    transaction.onerror = () => reject(transaction.error);
  });
}
