import type { Item } from "../calc";
import { parseAmount } from "../money";
import { normalizeName } from "./names";
import type { StoredBill } from "./model";

export type ItemDraft = { name: string; price: string; quantity: string };

export type ItemFieldError = "name" | "price" | "quantity";

export type ItemResult =
  | { ok: true; item: Omit<Item, "id" | "assignedTo"> }
  | { ok: false; field: ItemFieldError };

/** Turns what was typed into an item, or says which field is wrong (FR-7). */
export function parseItemDraft(draft: ItemDraft, currency: string): ItemResult {
  const name = normalizeName(draft.name);
  if (!name) return { ok: false, field: "name" };
  const unitPrice = parseAmount(draft.price, currency);
  if (unitPrice === null) return { ok: false, field: "price" };
  const qtyText = draft.quantity.trim() || "1";
  const quantity = /^\d+$/.test(qtyText) ? Number(qtyText) : 0;
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return { ok: false, field: "quantity" };
  }
  if (!Number.isSafeInteger(unitPrice * quantity)) {
    return { ok: false, field: "price" };
  }
  return { ok: true, item: { name, unitPrice, quantity } };
}

/** Sum of price × quantity over all items (FR-8). */
export function itemsSubtotal(bill: Pick<StoredBill, "items">): number {
  return bill.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
}

export function unassignedItems(bill: Pick<StoredBill, "items">): Item[] {
  return bill.items.filter((i) => i.assignedTo.length === 0);
}

/** Known people only, once each, in the order of the people list. */
function cleanAssignment(bill: StoredBill, ids: readonly string[]): string[] {
  const wanted = new Set(ids);
  return bill.people.filter((p) => wanted.has(p.id)).map((p) => p.id);
}

/** Adds an item, optionally already assigned (assign-on-add design). */
export function addItem(
  bill: StoredBill,
  item: Omit<Item, "assignedTo"> & { assignedTo?: readonly string[] },
): StoredBill {
  const { assignedTo = [], ...fields } = item;
  return {
    ...bill,
    items: [
      ...bill.items,
      { ...fields, assignedTo: cleanAssignment(bill, assignedTo) },
    ],
  };
}

/** Updates an item's fields; replaces who had it only when `assignedTo` is given. */
export function updateItem(
  bill: StoredBill,
  itemId: string,
  fields: Pick<Item, "name" | "unitPrice" | "quantity"> & {
    assignedTo?: readonly string[];
  },
): StoredBill {
  const { assignedTo, ...rest } = fields;
  return {
    ...bill,
    items: bill.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            ...rest,
            ...(assignedTo
              ? { assignedTo: cleanAssignment(bill, assignedTo) }
              : {}),
          }
        : i,
    ),
  };
}

export function removeItem(bill: StoredBill, itemId: string): StoredBill {
  return { ...bill, items: bill.items.filter((i) => i.id !== itemId) };
}

/** What `removeItem` took away, kept so the delete can be undone. */
export interface RemovedItem {
  item: Item;
  index: number;
  /** Marks before the delete: it can change transfers and drop them. */
  paid: StoredBill["paid"];
}

export function removedItem(
  bill: StoredBill,
  itemId: string,
): RemovedItem | null {
  const index = bill.items.findIndex((i) => i.id === itemId);
  if (index < 0) return null;
  return { item: bill.items[index], index, paid: bill.paid };
}

/**
 * Puts a deleted item back in its place, for people still on the bill. Paid
 * marks return too; `prunePaid` drops any that no longer fit.
 */
export function restoreItem(
  bill: StoredBill,
  removed: RemovedItem,
): StoredBill {
  const { item, index, paid } = removed;
  if (bill.items.some((i) => i.id === item.id)) return bill;
  return {
    ...bill,
    ...(paid ? { paid } : {}),
    items: [
      ...bill.items.slice(0, index),
      { ...item, assignedTo: cleanAssignment(bill, item.assignedTo) },
      ...bill.items.slice(index),
    ],
  };
}

/** Adds or removes one person on an item (FR-9). Order follows the people list. */
export function toggleAssignment(
  bill: StoredBill,
  itemId: string,
  personId: string,
): StoredBill {
  return {
    ...bill,
    items: bill.items.map((i) => {
      if (i.id !== itemId) return i;
      const on = new Set(i.assignedTo);
      if (on.has(personId)) on.delete(personId);
      else on.add(personId);
      return {
        ...i,
        assignedTo: bill.people.map((p) => p.id).filter((id) => on.has(id)),
      };
    }),
  };
}

/** "Everyone" shortcut: all people, or nobody if already everyone (FR-11). */
export function toggleEveryone(bill: StoredBill, itemId: string): StoredBill {
  const all = bill.people.map((p) => p.id);
  return {
    ...bill,
    items: bill.items.map((i) =>
      i.id === itemId
        ? { ...i, assignedTo: i.assignedTo.length === all.length ? [] : all }
        : i,
    ),
  };
}
