import { assertMinor, minorDigits } from "../money";
import {
  allocateEqualCapped,
  allocateEven,
  allocateOrZero,
  percentOf,
} from "./allocate";
import { settle } from "./settle";
import type {
  AdjustmentValue,
  Bill,
  BillResult,
  Issue,
  ItemShare,
  LineAmount,
} from "./types";

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Works out every number on the bill: totals, each person's share, balances
 * and the settlement. Pure and deterministic.
 *
 * Order (FR-14, decisions 11 and 13):
 *   subtotal → discounts → service (on the discounted subtotal)
 *   → tax (on discounted subtotal + service, or the discounted subtotal only)
 *
 * Each bill-level amount is rounded once (half up), then split between people
 * with largest-remainder rounding, so person totals add up exactly (FR-40).
 *
 * Product problems (unassigned items, payments that don't add up, …) come
 * back in `issues`. A malformed bill (bad ids, non-integer money) throws.
 */
export function calculateBill(bill: Bill): BillResult {
  validate(bill);
  const indexOf = new Map(bill.people.map((p, i) => [p.id, i]));
  const zeros = () => bill.people.map(() => 0);
  const issues: Issue[] = [];

  // Items (FR-7, FR-10)
  const shares: ItemShare[][] = bill.people.map(() => []);
  const itemsSubtotal = zeros();
  const unassigned: string[] = [];
  let subtotal = 0;
  for (const item of bill.items) {
    const itemTotal = item.unitPrice * item.quantity;
    assertMinor(itemTotal, `total of item ${item.id}`);
    subtotal += itemTotal;
    const who = bill.people.flatMap((p, i) =>
      item.assignedTo.includes(p.id) ? [i] : [],
    );
    if (who.length === 0) {
      unassigned.push(item.id);
      continue;
    }
    allocateEven(itemTotal, who.length).forEach((amount, k) => {
      shares[who[k]].push({ itemId: item.id, amount, sharedBy: who.length });
      itemsSubtotal[who[k]] += amount;
    });
  }
  if (unassigned.length > 0)
    issues.push({ type: "unassignedItems", itemIds: unassigned });

  // Discounts: applied in bill order, never more than the subtotal.
  const discountLines: LineAmount[] = [];
  let remaining = subtotal;
  let requested = 0;
  let proportionalTotal = 0;
  let equalTotal = 0;
  for (const d of bill.discounts) {
    const want = amountOf(d.value, subtotal);
    const applied = Math.min(want, remaining);
    requested += want;
    remaining -= applied;
    discountLines.push({ id: d.id, amount: applied });
    if (d.value.kind === "fixed" && d.split === "equal") equalTotal += applied;
    else proportionalTotal += applied;
  }
  const discount = proportionalTotal + equalTotal;
  if (requested > discount) {
    issues.push({
      type: "discountExceedsSubtotal",
      requested,
      applied: discount,
    });
  }
  const personDiscount = allocateOrZero(proportionalTotal, itemsSubtotal);
  const equal = allocateEqualCapped(
    equalTotal,
    itemsSubtotal,
    itemsSubtotal.map((s, i) => s - personDiscount[i]),
  );
  equal.parts.forEach((x, i) => (personDiscount[i] += x));

  const discounted = subtotal - discount;
  const personBase = itemsSubtotal.map((s, i) => s - personDiscount[i]);

  // Service, then tax (FR-14, FR-15)
  const chargeLines: LineAmount[] = [];
  let service = 0;
  for (const c of bill.charges) {
    if (c.type !== "service") continue;
    const amount = amountOf(c.value, discounted);
    chargeLines.push({ id: c.id, amount });
    service += amount;
  }
  const personService = allocateCharge(service, personBase, itemsSubtotal);

  const taxBase = bill.taxOnSubtotalOnly ? discounted : discounted + service;
  const personTaxBase = bill.taxOnSubtotalOnly
    ? personBase
    : personBase.map((b, i) => b + personService[i]);
  let tax = 0;
  for (const c of bill.charges) {
    if (c.type !== "tax") continue;
    const amount = amountOf(c.value, taxBase);
    chargeLines.push({ id: c.id, amount });
    tax += amount;
  }
  const personTax = allocateCharge(tax, personTaxBase, itemsSubtotal);
  // Keep chargeLines in the bill's own order.
  const chargeOrder = new Map(bill.charges.map((c, i) => [c.id, i]));
  chargeLines.sort((a, b) => chargeOrder.get(a.id)! - chargeOrder.get(b.id)!);

  const total = discounted + service + tax;
  const personTotal = personBase.map(
    (b, i) => b + personService[i] + personTax[i],
  );
  const unallocated = total - sum(personTotal);

  if (bill.receiptTotal != null && bill.receiptTotal !== total) {
    issues.push({
      type: "receiptMismatch",
      receiptTotal: bill.receiptTotal,
      calculatedTotal: total,
      difference: bill.receiptTotal - total,
    });
  }

  // Payers, balances, settlement (FR-17 – FR-20)
  const paid = zeros();
  for (const p of bill.payers) paid[indexOf.get(p.personId)!] += p.amount;
  const paidTotal = sum(paid);
  if (paidTotal !== total) {
    issues.push({
      type: "payerMismatch",
      paid: paidTotal,
      total,
      difference: paidTotal - total,
    });
  }
  const balance = paid.map((x, i) => x - personTotal[i]);
  const settlement =
    paidTotal === total && unallocated === 0
      ? settle(
          bill.people.map((p, i) => ({ personId: p.id, balance: balance[i] })),
        )
      : [];

  return {
    subtotal,
    discount,
    service,
    tax,
    total,
    discountLines,
    chargeLines,
    people: bill.people.map((p, i) => ({
      personId: p.id,
      items: shares[i],
      itemsSubtotal: itemsSubtotal[i],
      discount: personDiscount[i],
      service: personService[i],
      tax: personTax[i],
      total: personTotal[i],
      paid: paid[i],
      balance: balance[i],
    })),
    settlement,
    issues,
    unallocated,
  };
}

/**
 * Splits a charge by what each person is actually charged on. If that is 0
 * for everyone (e.g. a 100% discount followed by a fixed service fee), falls
 * back to their item subtotals, so the charge still lands on someone.
 */
function allocateCharge(
  amount: number,
  weights: readonly number[],
  fallback: readonly number[],
): number[] {
  return weights.some((w) => w > 0)
    ? allocateOrZero(amount, weights)
    : allocateOrZero(amount, fallback);
}

function amountOf(value: AdjustmentValue, base: number): number {
  return value.kind === "percent"
    ? percentOf(base, value.basisPoints)
    : value.amount;
}

/** Throws on a structurally broken bill. These are programming errors, not user errors. */
function validate(bill: Bill): void {
  minorDigits(bill.currency);
  const people = new Set<string>();
  for (const p of bill.people) {
    if (people.has(p.id)) throw new RangeError(`Duplicate person id: ${p.id}`);
    people.add(p.id);
  }
  const known = (id: string, where: string) => {
    if (!people.has(id))
      throw new RangeError(`Unknown person id ${id} in ${where}`);
  };
  for (const item of bill.items) {
    assertMinor(item.unitPrice, `unitPrice of item ${item.id}`);
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new RangeError(
        `quantity of item ${item.id} must be a whole number ≥ 1`,
      );
    }
    item.assignedTo.forEach((id) => known(id, `item ${item.id}`));
  }
  const values = [...bill.charges, ...bill.discounts].map(
    (x) => [x.id, x.value] as const,
  );
  for (const [id, v] of values) {
    if (v.kind === "percent")
      assertMinor(v.basisPoints, `basisPoints of ${id}`);
    else assertMinor(v.amount, `amount of ${id}`);
  }
  for (const p of bill.payers) {
    known(p.personId, "payers");
    assertMinor(p.amount, `amount paid by ${p.personId}`);
  }
  if (bill.receiptTotal != null) assertMinor(bill.receiptTotal, "receiptTotal");
}
