import type { AnimalKind, Wear } from "../bill/animals";
import type { Minor } from "../money";

/** A person on the bill. `name` is shown as typed. */
export interface Person {
  id: string;
  name: string;
  /** Avatar (FR-3b). The math ignores it. */
  animal?: AnimalKind;
  /** Something their animal wears (FR-3b). The math ignores it. */
  wear?: Wear;
}

export interface Item {
  id: string;
  name: string;
  /** Price of one unit, in minor units. */
  unitPrice: Minor;
  /** Whole number, at least 1 (FR-7). */
  quantity: number;
  /** Person ids. Several ids = a shared item, split evenly (FR-10). */
  assignedTo: string[];
}

/**
 * A percentage or a fixed amount (FR-13).
 * Percentages are in basis points: 1000 = 10%, 550 = 5.5%.
 */
export type AdjustmentValue =
  { kind: "percent"; basisPoints: number } | { kind: "fixed"; amount: Minor };

export interface Charge {
  id: string;
  type: "service" | "tax";
  label?: string;
  value: AdjustmentValue;
}

export interface Discount {
  id: string;
  label?: string;
  value: AdjustmentValue;
  /**
   * Only for fixed discounts: "equal" splits it equally among people with
   * items, capped at each person's subtotal (FR-15, decision 13).
   * Default "proportional".
   */
  split?: "proportional" | "equal";
}

export interface Payer {
  personId: string;
  amount: Minor;
}

export interface Bill {
  id: string;
  title: string;
  /** Calendar date, YYYY-MM-DD. */
  date: string;
  /** ISO 4217 code. */
  currency: string;
  people: Person[];
  items: Item[];
  charges: Charge[];
  discounts: Discount[];
  payers: Payer[];
  /** Tax on the discounted subtotal only, not on subtotal + service (FR-14). */
  taxOnSubtotalOnly: boolean;
  /** Total printed on the receipt, for the FR-16 check. */
  receiptTotal?: Minor | null;
}

// ---- Results ----

export interface ItemShare {
  itemId: string;
  amount: Minor;
  /** How many people share the item; 2 → shown as "½" (FR-22). */
  sharedBy: number;
}

export interface PersonResult {
  personId: string;
  items: ItemShare[];
  itemsSubtotal: Minor;
  discount: Minor;
  service: Minor;
  tax: Minor;
  /** What this person owes: itemsSubtotal − discount + service + tax. */
  total: Minor;
  paid: Minor;
  /** paid − total (FR-19). Positive = is owed money. */
  balance: number;
}

export interface LineAmount {
  id: string;
  amount: Minor;
}

export interface Transfer {
  from: string;
  to: string;
  amount: Minor;
}

export type Issue =
  | { type: "unassignedItems"; itemIds: string[] }
  | { type: "discountExceedsSubtotal"; requested: Minor; applied: Minor }
  | {
      type: "receiptMismatch";
      receiptTotal: Minor;
      calculatedTotal: Minor;
      /** receiptTotal − calculatedTotal */
      difference: number;
    }
  | {
      type: "payerMismatch";
      paid: Minor;
      total: Minor;
      /** paid − total */
      difference: number;
    };

export interface BillResult {
  subtotal: Minor;
  discount: Minor;
  service: Minor;
  tax: Minor;
  total: Minor;
  /** Amount per discount and per charge, in bill order. */
  discountLines: LineAmount[];
  chargeLines: LineAmount[];
  people: PersonResult[];
  /** Fewest-transfer settlement (FR-20). Empty while payments don't add up. */
  settlement: Transfer[];
  issues: Issue[];
  /**
   * Part of the total not assigned to anyone (from unassigned items).
   * 0 for a shareable bill; person totals then add up exactly to `total`.
   */
  unallocated: Minor;
}
