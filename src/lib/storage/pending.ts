import type { StoredBill } from "../bill";
import { getBill, putBill } from "./db";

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

/** Writes a leftover pending copy to IndexedDB if it is newer. */
export async function flushPending(): Promise<void> {
  const pending = readPending();
  if (!pending) return;
  const stored = await getBill(pending.id);
  if (!stored || stored.updatedAt < pending.updatedAt) await putBill(pending);
  clearPending(pending);
}
