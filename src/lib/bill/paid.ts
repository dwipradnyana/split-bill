import type { Transfer } from "../calc";
import { computeBill } from "./compute";
import type { StoredBill } from "./model";
import type { PaidMark } from "./payment";

const same = (m: PaidMark, t: Transfer) =>
  m.from === t.from && m.to === t.to && m.amount === t.amount;

/** True when this exact transfer (same people, same amount) is marked paid. */
export function isPaid(
  paid: readonly PaidMark[] | undefined,
  t: Transfer,
): boolean {
  return paid?.some((m) => same(m, t)) ?? false;
}

function withPaid(bill: StoredBill, paid: PaidMark[]): StoredBill {
  const next: StoredBill = { ...bill, paid };
  if (paid.length === 0) delete next.paid;
  return next;
}

/** Marks a transfer paid, or unmarks it. */
export function togglePaid(bill: StoredBill, t: Transfer): StoredBill {
  const paid = bill.paid ?? [];
  return isPaid(paid, t)
    ? withPaid(
        bill,
        paid.filter((m) => !same(m, t)),
      )
    : withPaid(bill, [...paid, { from: t.from, to: t.to, amount: t.amount }]);
}

/**
 * Keeps only marks that match a transfer in the current settlement, so an
 * edit that changes an amount un-marks it. Same object when nothing changes.
 * While the settlement is held (payments don't add up, items unassigned)
 * there is nothing to compare against, so marks are kept: typing a payer
 * amount digit by digit must not wipe them.
 */
export function prunePaid(bill: StoredBill): StoredBill {
  if (!bill.paid) return bill;
  const result = computeBill(bill);
  const held =
    result.unallocated !== 0 ||
    result.issues.some((i) => i.type === "payerMismatch");
  if (held) return bill;
  const settlement = result.settlement;
  const kept = bill.paid.filter((m) => settlement.some((t) => same(m, t)));
  return kept.length === bill.paid.length ? bill : withPaid(bill, kept);
}

/** How much of a person's transfers, in or out, is marked paid. */
export function settledAmount(
  paid: readonly PaidMark[] | undefined,
  settlement: readonly Transfer[],
  personId: string,
): number {
  return settlement
    .filter((t) => t.from === personId || t.to === personId)
    .filter((t) => isPaid(paid, t))
    .reduce((sum, t) => sum + t.amount, 0);
}

/** How many transfers in the settlement are marked paid. */
export function paidCount(
  paid: readonly PaidMark[] | undefined,
  settlement: readonly Transfer[],
): number {
  return settlement.filter((t) => isPaid(paid, t)).length;
}
