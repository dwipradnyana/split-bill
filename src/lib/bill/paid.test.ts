import { describe, expect, it } from "vitest";
import { computeBill } from "./compute";
import { createBill, duplicateBill, type StoredBill } from "./model";
import {
  isPaid,
  paidCount,
  prunePaid,
  settledAmount,
  togglePaid,
} from "./paid";

/** Ayu paid 60.000; Budi owes 20.000, Citra owes 30.000. */
function bill(): StoredBill {
  return {
    ...createBill({ id: "x", now: 1, date: "2026-12-01", currency: "IDR" }),
    people: [
      { id: "a", name: "Ayu" },
      { id: "b", name: "Budi" },
      { id: "c", name: "Citra" },
    ],
    items: [
      { id: "i1", name: "A", unitPrice: 10000, quantity: 1, assignedTo: ["a"] },
      { id: "i2", name: "B", unitPrice: 20000, quantity: 1, assignedTo: ["b"] },
      { id: "i3", name: "C", unitPrice: 30000, quantity: 1, assignedTo: ["c"] },
    ],
  };
}

const transfers = (b: StoredBill) => computeBill(b).settlement;

describe("paid marks (payment-info design)", () => {
  it("togglePaid marks then unmarks a transfer", () => {
    const b = bill();
    const t = transfers(b)[0];
    const marked = togglePaid(b, t);
    expect(isPaid(marked.paid, t)).toBe(true);
    const unmarked = togglePaid(marked, t);
    expect(isPaid(unmarked.paid, t)).toBe(false);
    expect(unmarked.paid).toBeUndefined();
  });

  it("prunePaid keeps a mark that still matches", () => {
    const b = togglePaid(bill(), transfers(bill())[0]);
    expect(prunePaid(b)).toBe(b);
  });

  it("prunePaid drops a mark when the amount changes", () => {
    const b = togglePaid(bill(), { from: "b", to: "a", amount: 20000 });
    const edited: StoredBill = {
      ...b,
      items: b.items.map((i) =>
        i.id === "i2" ? { ...i, unitPrice: 25000 } : i,
      ),
    };
    const pruned = prunePaid(edited);
    expect(pruned.paid).toBeUndefined();
    expect(isPaid(pruned.paid, transfers(pruned)[0])).toBe(false);
  });

  it("prunePaid keeps marks while the settlement is held", () => {
    const b = togglePaid(bill(), transfers(bill())[0]);
    const held: StoredBill = {
      ...b,
      payment: { kind: "split", payers: [{ personId: "a", amount: 1 }] },
    };
    expect(computeBill(held).settlement).toEqual([]);
    expect(prunePaid(held)).toBe(held);
  });

  it("a mark survives typing a payer amount through a held state", () => {
    const split = (amount: number): StoredBill["payment"] => ({
      kind: "split",
      payers: [{ personId: "a", amount }],
    });
    const start = { ...bill(), payment: split(60000) };
    const t = transfers(start)[0];
    let b = prunePaid(togglePaid(start, t));
    for (const amount of [6000, 600, 6000, 60000]) {
      b = prunePaid({ ...b, payment: split(amount) });
    }
    expect(isPaid(b.paid, t)).toBe(true);
  });

  it("paidCount counts only matching marks", () => {
    const b: StoredBill = {
      ...bill(),
      paid: [
        { from: "b", to: "a", amount: 20000 },
        { from: "c", to: "a", amount: 1 },
      ],
    };
    expect(paidCount(b.paid, transfers(b))).toBe(1);
  });

  it("duplicateBill does not copy paid marks but keeps payTo", () => {
    const b: StoredBill = {
      ...togglePaid(bill(), transfers(bill())[0]),
      payTo: { a: [{ provider: "BCA", number: "123" }] },
    };
    const copy = duplicateBill(b, "y", 2);
    expect(copy.paid).toBeUndefined();
    expect(copy.payTo).toEqual(b.payTo);
  });
});

describe("settledAmount", () => {
  it("adds up marked transfers for the payer and the receiver", () => {
    const b = togglePaid(bill(), { from: "b", to: "a", amount: 20000 });
    const all = transfers(b);
    expect(settledAmount(b.paid, all, "b")).toBe(20000);
    expect(settledAmount(b.paid, all, "a")).toBe(20000);
    expect(settledAmount(b.paid, all, "c")).toBe(0);
    expect(settledAmount(undefined, all, "b")).toBe(0);
  });
});
