import type { Charge, Discount, Item } from "../calc";
import {
  computeBill,
  createBill,
  parseItemDraft,
  type StoredBill,
} from "../bill";
import { formatAmount, minorDigits, type Minor } from "../money";
import type { DraftExtra, DraftItem, ScanDraft, Unsure } from "./draft";

/**
 * The review sheet's editable rows, its receipt check, and turning a checked
 * draft into a bill (FR-45 – FR-47). Pure, so it is unit tested.
 */

export interface ReviewRow {
  key: string;
  name: string;
  quantity: string;
  price: string;
  unsure?: Unsure;
}

/** Same style as the app's price inputs: "50000", "12.50". */
function priceText(minor: Minor, currency: string): string {
  return formatAmount(minor, currency, "en-US").replace(/,/g, "");
}

export function toRows(draft: ScanDraft, newKey: () => string): ReviewRow[] {
  return draft.items.map((i) => {
    const row: ReviewRow = {
      key: newKey(),
      name: i.name,
      quantity: String(i.quantity),
      price: priceText(i.unitPrice, draft.currency),
    };
    if (i.unsure) row.unsure = i.unsure;
    return row;
  });
}

/**
 * The rows as items, using the same rules as the item sheet (FR-7). A row
 * left completely empty is skipped; any other row that doesn't parse is bad.
 */
export function rowsToItems(
  rows: readonly ReviewRow[],
  currency: string,
): { ok: true; items: DraftItem[] } | { ok: false; badKeys: string[] } {
  const items: DraftItem[] = [];
  const badKeys: string[] = [];
  for (const row of rows) {
    if (!row.name.trim() && !row.price.trim()) continue;
    const r = parseItemDraft(
      { name: row.name, price: row.price, quantity: row.quantity },
      currency,
    );
    if (r.ok) items.push(r.item);
    else badKeys.push(row.key);
  }
  return badKeys.length ? { ok: false, badKeys } : { ok: true, items };
}

function chargeValue(extra: DraftExtra): Charge["value"] {
  return extra.basisPoints
    ? { kind: "percent", basisPoints: extra.basisPoints }
    : { kind: "fixed", amount: extra.amount };
}

/**
 * Creates the bill a checked draft describes: items unassigned (decision 24),
 * extras as % when printed, else fixed, and the receipt total filled in.
 */
export function billFromDraft(
  draft: ScanDraft,
  opts: { id: string; now: number; today: string; newId: () => string },
): StoredBill {
  const base = createBill({
    id: opts.id,
    now: opts.now,
    date: draft.date ?? opts.today,
    currency: draft.currency,
  });
  const items: Item[] = draft.items.map((i) => ({
    id: opts.newId(),
    name: i.name,
    unitPrice: i.unitPrice,
    quantity: i.quantity,
    assignedTo: [],
  }));
  const charges: Charge[] = [];
  if (draft.service) {
    charges.push({
      id: opts.newId(),
      type: "service",
      value: chargeValue(draft.service),
    });
  }
  if (draft.tax) {
    charges.push({
      id: opts.newId(),
      type: "tax",
      value: chargeValue(draft.tax),
    });
  }
  const discounts: Discount[] = draft.discounts.map((d) => ({
    id: opts.newId(),
    ...(d.label ? { label: d.label } : {}),
    value: { kind: "fixed", amount: d.amount },
    split: "proportional",
  }));

  const bill: StoredBill = {
    ...base,
    title: draft.place,
    items,
    charges,
    discounts,
    receiptTotal: draft.total,
    fromReceipt: { items: items.length },
  };

  return checkPercents(bill, draft);
}

/**
 * A printed % is kept only when it reproduces the printed amount (within
 * 1% or one main unit, for receipts that round); otherwise the printed
 * amount wins. A tax % can be on subtotal + service or on the subtotal
 * only (FR-14): the base that lands closer is used.
 */
function checkPercents(bill: StoredBill, draft: ScanDraft): StoredBill {
  const tolerance = (printed: Minor) =>
    Math.max(10 ** minorDigits(bill.currency), Math.round(printed / 100));
  const toFixed = (b: StoredBill, type: Charge["type"], amount: Minor) => ({
    ...b,
    charges: b.charges.map((c) =>
      c.type === type ? { ...c, value: { kind: "fixed" as const, amount } } : c,
    ),
  });

  let next = bill;
  const { service, tax } = draft;
  if (service?.basisPoints) {
    const off = Math.abs(computeBill(next).service - service.amount);
    if (off > tolerance(service.amount)) {
      next = toFixed(next, "service", service.amount);
    }
  }
  if (tax?.basisPoints) {
    const onAll = Math.abs(computeBill(next).tax - tax.amount);
    const subtotalOnly = { ...next, taxOnSubtotalOnly: true };
    const onSubtotal = draft.service
      ? Math.abs(computeBill(subtotalOnly).tax - tax.amount)
      : Infinity;
    if (Math.min(onAll, onSubtotal) > tolerance(tax.amount)) {
      next = toFixed(next, "tax", tax.amount);
    } else if (onSubtotal < onAll) {
      next = subtotalOnly;
    }
  }
  return next;
}

/** Items total and the FR-16 check against the printed total. */
export function draftCheck(draft: ScanDraft): {
  itemsTotal: Minor;
  total: Minor | null;
  difference: number | null;
} {
  let n = 0;
  const bill = billFromDraft(draft, {
    id: "check",
    now: 0,
    today: "2000-01-01",
    newId: () => `c${++n}`,
  });
  const result = computeBill(bill);
  return {
    itemsTotal: result.subtotal,
    total: draft.total,
    difference: draft.total === null ? null : draft.total - result.total,
  };
}
