import type { AdjustmentValue, Charge, Discount, Payer } from "../calc";
import { parseAmount } from "../money";
import { normalizeName } from "./names";
import type { Payment, StoredBill } from "./model";

export type AdjustmentDraft = {
  mode: "percent" | "fixed";
  value: string;
};

/** "10" → 1000, "5.5" → 550, "7,25" → 725. Null unless 0 < n ≤ 100 with ≤ 2 decimals. */
export function parsePercent(input: string): number | null {
  const s = input.trim().replace(/%$/, "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return bp > 0 && bp <= 10000 ? bp : null;
}

/** Turns what was typed into a percent or fixed value, or null if invalid (FR-13). */
export function parseAdjustment(
  draft: AdjustmentDraft,
  currency: string,
): AdjustmentValue | null {
  if (draft.mode === "percent") {
    const basisPoints = parsePercent(draft.value);
    return basisPoints === null ? null : { kind: "percent", basisPoints };
  }
  const amount = parseAmount(draft.value, currency);
  return amount === null || amount === 0 ? null : { kind: "fixed", amount };
}

function cleanLabel(label: string | undefined): string | undefined {
  return normalizeName(label ?? "") || undefined;
}

export function upsertCharge(bill: StoredBill, charge: Charge): StoredBill {
  const next = { ...charge, label: cleanLabel(charge.label) };
  const exists = bill.charges.some((c) => c.id === charge.id);
  return {
    ...bill,
    charges: exists
      ? bill.charges.map((c) => (c.id === charge.id ? next : c))
      : [...bill.charges, next],
  };
}

export function removeCharge(bill: StoredBill, id: string): StoredBill {
  return { ...bill, charges: bill.charges.filter((c) => c.id !== id) };
}

export function upsertDiscount(
  bill: StoredBill,
  discount: Discount,
): StoredBill {
  // "equal" only means something for fixed discounts.
  const split: Discount["split"] =
    discount.value.kind === "fixed" && discount.split === "equal"
      ? "equal"
      : undefined;
  const next = { ...discount, label: cleanLabel(discount.label), split };
  const exists = bill.discounts.some((d) => d.id === discount.id);
  return {
    ...bill,
    discounts: exists
      ? bill.discounts.map((d) => (d.id === discount.id ? next : d))
      : [...bill.discounts, next],
  };
}

export function removeDiscount(bill: StoredBill, id: string): StoredBill {
  return { ...bill, discounts: bill.discounts.filter((d) => d.id !== id) };
}

/** Receipt total field (FR-16). Empty clears it; null means invalid text. */
export function setReceiptTotal(
  bill: StoredBill,
  input: string,
): StoredBill | null {
  if (!input.trim()) return { ...bill, receiptTotal: null };
  const amount = parseAmount(input, bill.currency);
  return amount === null ? null : { ...bill, receiptTotal: amount };
}

/** One person paid everything (FR-17 default). */
export function paySingle(bill: StoredBill, personId: string): StoredBill {
  return { ...bill, payment: { kind: "single", personId } };
}

/** Switches to several payers, starting with the current payer paying `total`. */
export function startSplitPayment(bill: StoredBill, total: number): StoredBill {
  const first =
    bill.payment.kind === "single"
      ? (bill.payment.personId ?? bill.people[0]?.id)
      : undefined;
  const payers: Payer[] = first ? [{ personId: first, amount: total }] : [];
  return { ...bill, payment: { kind: "split", payers } };
}

/** Sets what one person paid; 0 removes them from the payers (FR-17). */
export function setPayerAmount(
  bill: StoredBill,
  personId: string,
  amount: number,
): StoredBill {
  if (bill.payment.kind !== "split") return bill;
  const others = bill.payment.payers.filter((p) => p.personId !== personId);
  const withThis = amount > 0 ? [...others, { personId, amount }] : others;
  const payers = bill.people
    .map((p) => withThis.find((x) => x.personId === p.id))
    .filter((p): p is Payer => Boolean(p));
  const payment: Payment = { kind: "split", payers };
  return { ...bill, payment };
}
