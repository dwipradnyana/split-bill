import { calculateBill, type BillResult, type Payer } from "../calc";
import type { StoredBill } from "./model";

/**
 * Runs the calc engine on a saved bill. A "single" payment becomes one payer
 * who paid the full total; with no payer chosen, that's the first person.
 */
export function computeBill(bill: StoredBill): BillResult {
  const { payment, ...rest } = bill;
  if (payment.kind === "split")
    return calculateBill({ ...rest, payers: payment.payers });

  const payerId = payment.personId ?? bill.people[0]?.id;
  const draft = calculateBill({ ...rest, payers: [] });
  if (!payerId) return draft;
  const payers: Payer[] = [{ personId: payerId, amount: draft.total }];
  return calculateBill({ ...rest, payers });
}

export type Step = "setup" | "items" | "extras" | "summary";

export const STEPS: readonly Step[] = ["setup", "items", "extras", "summary"];

/** Where to reopen a bill from the home list. */
export function resumeStep(bill: StoredBill): Step {
  if (bill.people.length === 0) return "setup";
  if (
    bill.items.length === 0 ||
    bill.items.some((i) => i.assignedTo.length === 0)
  ) {
    return "items";
  }
  return "summary";
}

/**
 * True when the owner opened a bill but entered nothing: no title, people,
 * items, extras or receipt total, and it was never scanned or shared. Home
 * deletes these instead of listing them as drafts.
 */
export function isBlankBill(bill: StoredBill): boolean {
  return (
    !bill.title.trim() &&
    bill.people.length === 0 &&
    bill.items.length === 0 &&
    bill.charges.length === 0 &&
    bill.discounts.length === 0 &&
    bill.receiptTotal === null &&
    !bill.fromReceipt &&
    !bill.published
  );
}
