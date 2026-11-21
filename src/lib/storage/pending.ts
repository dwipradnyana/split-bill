import type { Friend, StoredBill } from "../bill";
import { deleteFriend, getBill, putBill, putFriend } from "./db";

/**
 * Safety net for FR-35. IndexedDB writes are async, and a browser may abort
 * one that is still in flight when the tab reloads or closes (seen in
 * WebKit). So every change is also written synchronously to localStorage,
 * and the next page load finishes any write that didn't land.
 */
const KEY = "splitbill:pendingBill";

export function readPending(): StoredBill | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredBill) : null;
  } catch {
    return null;
  }
}

export function savePending(bill: StoredBill): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(bill));
  } catch {
    // Storage full or blocked: IndexedDB is still the primary copy.
  }
}

/** Forgets the pending copy once IndexedDB has this exact version. */
export function clearPending(bill: StoredBill): void {
  const pending = readPending();
  if (pending?.id === bill.id && pending.updatedAt === bill.updatedAt) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Ignore: a stale pending copy is harmless (older versions never win).
    }
  }
}

// ---- saved friends (FR-4) ----

const FRIENDS_KEY = "splitbill:pendingFriends";

function readPendingFriends(): Record<string, Friend> {
  try {
    return JSON.parse(localStorage.getItem(FRIENDS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writePendingFriends(map: Record<string, Friend>): void {
  try {
    if (Object.keys(map).length === 0) localStorage.removeItem(FRIENDS_KEY);
    else localStorage.setItem(FRIENDS_KEY, JSON.stringify(map));
  } catch {
    // Storage full or blocked: IndexedDB is still the primary copy.
  }
}

/**
 * Saves a friend so it survives an immediate reload: a synchronous pending
 * copy first, then IndexedDB. The pending copy is dropped once this exact
 * version is stored.
 */
export async function saveFriend(friend: Friend): Promise<void> {
  writePendingFriends({ ...readPendingFriends(), [friend.id]: friend });
  await putFriend(friend);
  const map = readPendingFriends();
  if (JSON.stringify(map[friend.id]) === JSON.stringify(friend)) {
    delete map[friend.id];
    writePendingFriends(map);
  }
}

/** Deletes a friend, including any pending copy that would bring it back. */
export async function removeFriend(id: string): Promise<void> {
  const map = readPendingFriends();
  delete map[id];
  writePendingFriends(map);
  await deleteFriend(id);
}

/** Finishes any bill or friend write the browser dropped last time. */
export async function flushPending(): Promise<void> {
  const pending = readPending();
  if (pending) {
    const stored = await getBill(pending.id);
    if (!stored || stored.updatedAt < pending.updatedAt) await putBill(pending);
    clearPending(pending);
  }
  const friends = Object.values(readPendingFriends());
  for (const f of friends) await putFriend(f);
  if (friends.length > 0) writePendingFriends({});
}
