import type { Friend, StoredBill } from "../bill";

/**
 * On-device storage (FR-35 – FR-37) in IndexedDB. The editable bill never
 * leaves the phone.
 *
 * Stores:
 * - bills    keyPath "id"
 * - friends  keyPath "id"
 * - settings key → value (e.g. current bill id, last currency)
 */
const DB_NAME = "split-bill";
const DB_VERSION = 1;

type StoreName = "bills" | "friends" | "settings";

export interface Settings {
  currentBillId: string;
  lastCurrency: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("bills", { keyPath: "id" });
      db.createObjectStore("friends", { keyPath: "id" });
      db.createObjectStore("settings");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    // Resolve when the write is committed, not just requested.
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---- bills ----

export const getBill = (id: string) =>
  run<StoredBill | undefined>("bills", "readonly", (s) => s.get(id));

export const putBill = (bill: StoredBill) =>
  run("bills", "readwrite", (s) => s.put(bill)).then(() => undefined);

export const deleteBill = (id: string) =>
  run("bills", "readwrite", (s) => s.delete(id));

/** All bills, most recently changed first (FR-36). */
export const listBills = () =>
  run<StoredBill[]>("bills", "readonly", (s) => s.getAll()).then((bills) =>
    bills.sort((a, b) => b.updatedAt - a.updatedAt),
  );

// ---- friends ----

export const listFriends = () =>
  run<Friend[]>("friends", "readonly", (s) => s.getAll());

export const putFriend = (friend: Friend) =>
  run("friends", "readwrite", (s) => s.put(friend)).then(() => undefined);

export const deleteFriend = (id: string) =>
  run("friends", "readwrite", (s) => s.delete(id));

// ---- settings ----

export const getSetting = <K extends keyof Settings>(key: K) =>
  run<Settings[K] | undefined>("settings", "readonly", (s) => s.get(key));

export const setSetting = <K extends keyof Settings>(
  key: K,
  value: Settings[K],
) =>
  run("settings", "readwrite", (s) => s.put(value, key)).then(() => undefined);

export const clearSetting = (key: keyof Settings) =>
  run("settings", "readwrite", (s) => s.delete(key));

/** For tests: forget the open connection. */
export function resetConnectionForTests(): void {
  dbPromise = null;
}
