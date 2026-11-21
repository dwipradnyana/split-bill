import { describe, expect, it } from "vitest";
import { calculateBill } from "./calculate";
import type { AdjustmentValue, Bill, BillResult, Item } from "./types";

// ---- helpers ----

const people = (...names: string[]) => names.map((n) => ({ id: n, name: n }));
const item = (
  id: string,
  unitPrice: number,
  assignedTo: string[],
  quantity = 1,
): Item => ({
  id,
  name: id,
  unitPrice,
  quantity,
  assignedTo,
});
const pct = (basisPoints: number): AdjustmentValue => ({
  kind: "percent",
  basisPoints,
});
const fixed = (amount: number): AdjustmentValue => ({ kind: "fixed", amount });

function makeBill(over: Partial<Bill> = {}): Bill {
  return {
    id: "bill",
    title: "Test",
    date: "2026-11-20",
    currency: "IDR",
    people: people("A", "B", "C", "D"),
    items: [],
    charges: [],
    discounts: [],
    payers: [],
    taxOnSubtotalOnly: false,
    receiptTotal: null,
    ...over,
  };
}

/** The worked example from §8 of the requirements. */
const warungX = (over: Partial<Bill> = {}) =>
  makeBill({
    items: [
      item("nasi", 50000, ["A", "B"]),
      item("mie", 30000, ["C"]),
      item("sate", 40000, ["D"]),
      item("esteh", 5000, ["A", "B", "C", "D"], 4),
    ],
    charges: [
      { id: "svc", type: "service", value: pct(500) },
      { id: "tax", type: "tax", value: pct(1000) },
    ],
    payers: [{ personId: "A", amount: 161700 }],
    ...over,
  });

const person = (r: BillResult, id: string) =>
  r.people.find((p) => p.personId === id)!;
const totals = (r: BillResult) =>
  Object.fromEntries(r.people.map((p) => [p.personId, p.total]));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ---- tests ----

describe("calculateBill: §8 worked example (golden)", () => {
  const r = calculateBill(warungX());

  it("computes the bill totals", () => {
    expect(r).toMatchObject({
      subtotal: 140000,
      discount: 0,
      service: 7000,
      tax: 14700,
      total: 161700,
      unallocated: 0,
      issues: [],
    });
    expect(r.chargeLines).toEqual([
      { id: "svc", amount: 7000 },
      { id: "tax", amount: 14700 },
    ]);
  });

  it("computes what each person owes", () => {
    expect(totals(r)).toEqual({ A: 34650, B: 34650, C: 40425, D: 51975 });
    expect(person(r, "A")).toEqual({
      personId: "A",
      items: [
        { itemId: "nasi", amount: 25000, sharedBy: 2 },
        { itemId: "esteh", amount: 5000, sharedBy: 4 },
      ],
      itemsSubtotal: 30000,
      discount: 0,
      service: 1500,
      tax: 3150,
      total: 34650,
      paid: 161700,
      balance: 127050,
    });
    expect(person(r, "C")).toMatchObject({
      itemsSubtotal: 35000,
      service: 1750,
      tax: 3675,
    });
    expect(person(r, "D")).toMatchObject({
      itemsSubtotal: 45000,
      service: 2250,
      tax: 4725,
    });
  });

  it("settles with three transfers to A", () => {
    expect(r.settlement).toEqual([
      { from: "B", to: "A", amount: 34650 },
      { from: "C", to: "A", amount: 40425 },
      { from: "D", to: "A", amount: 51975 },
    ]);
  });
});

describe("calculateBill: items (FR-7, FR-10, FR-11)", () => {
  it("splits a shared item only among the people assigned", () => {
    const r = calculateBill(
      makeBill({ items: [item("nasi", 50000, ["A", "B"])] }),
    );
    expect(totals(r)).toEqual({ A: 25000, B: 25000, C: 0, D: 0 });
  });

  it("rounds uneven shares so they still add up", () => {
    const r = calculateBill(
      makeBill({
        currency: "USD",
        items: [item("pizza", 1000, ["A", "B", "C"])],
      }),
    );
    expect(r.people.map((p) => p.itemsSubtotal)).toEqual([334, 333, 333, 0]);
  });

  it("multiplies price by quantity", () => {
    const r = calculateBill(makeBill({ items: [item("teh", 5000, ["A"], 3)] }));
    expect(r.subtotal).toBe(15000);
  });

  it("ignores duplicate assignments and follows people order", () => {
    const r = calculateBill(
      makeBill({ items: [item("x", 3, ["B", "A", "B"])] }),
    );
    expect(person(r, "A").items).toEqual([
      { itemId: "x", amount: 2, sharedBy: 2 },
    ]);
    expect(person(r, "B").items).toEqual([
      { itemId: "x", amount: 1, sharedBy: 2 },
    ]);
  });

  it("flags unassigned items and leaves their amount unallocated (FR-12)", () => {
    const r = calculateBill(
      makeBill({
        items: [item("a", 10000, ["A"]), item("lost", 4000, [])],
        payers: [{ personId: "A", amount: 14000 }],
      }),
    );
    expect(r.issues).toContainEqual({
      type: "unassignedItems",
      itemIds: ["lost"],
    });
    expect(r.unallocated).toBe(4000);
    expect(r.settlement).toEqual([]);
  });
});

describe("calculateBill: charges (FR-13, FR-14, FR-15)", () => {
  it("can tax the subtotal only", () => {
    const r = calculateBill(warungX({ taxOnSubtotalOnly: true, payers: [] }));
    expect(r.tax).toBe(14000);
    expect(r.total).toBe(161000);
    expect(person(r, "A").tax).toBe(3000);
    expect(sum(r.people.map((p) => p.total))).toBe(161000);
  });

  it("treats a fixed service charge like a percentage of the same size", () => {
    const r = calculateBill(
      warungX({
        charges: [
          { id: "svc", type: "service", value: fixed(7000) },
          { id: "tax", type: "tax", value: pct(1000) },
        ],
      }),
    );
    expect(totals(r)).toEqual({ A: 34650, B: 34650, C: 40425, D: 51975 });
  });

  it("does not compound several taxes", () => {
    const r = calculateBill(
      warungX({
        charges: [
          { id: "t1", type: "tax", value: pct(1000) },
          { id: "t2", type: "tax", value: pct(100) },
        ],
        payers: [],
      }),
    );
    expect(r.chargeLines).toEqual([
      { id: "t1", amount: 14000 },
      { id: "t2", amount: 1400 },
    ]);
  });

  it("keeps charge lines in bill order", () => {
    const r = calculateBill(
      warungX({
        charges: [
          { id: "tax", type: "tax", value: pct(1000) },
          { id: "svc", type: "service", value: pct(500) },
        ],
      }),
    );
    expect(r.chargeLines.map((l) => l.id)).toEqual(["tax", "svc"]);
    expect(r.total).toBe(161700);
  });
});

describe("calculateBill: discounts (FR-14, FR-15, decision 13)", () => {
  it("applies a percent discount before service and tax", () => {
    const r = calculateBill(
      warungX({ discounts: [{ id: "d", value: pct(1000) }], payers: [] }),
    );
    expect(r).toMatchObject({
      discount: 14000,
      service: 6300,
      tax: 13230,
      total: 145530,
    });
    expect(person(r, "A").discount).toBe(3000);
    expect(sum(r.people.map((p) => p.total))).toBe(145530);
  });

  it("splits a fixed discount proportionally by default", () => {
    const r = calculateBill(
      warungX({ discounts: [{ id: "d", value: fixed(14000) }] }),
    );
    expect(r.people.map((p) => p.discount)).toEqual([3000, 3000, 3500, 4500]);
  });

  it("can split a fixed discount equally", () => {
    const r = calculateBill(
      warungX({
        discounts: [{ id: "d", value: fixed(20000), split: "equal" }],
      }),
    );
    expect(r.people.map((p) => p.discount)).toEqual([5000, 5000, 5000, 5000]);
  });

  it("leaves people without items out of an equal split", () => {
    const r = calculateBill(
      makeBill({
        people: people("A", "B", "C"),
        items: [item("x", 30000, ["A"]), item("y", 30000, ["B"])],
        discounts: [{ id: "d", value: fixed(10000), split: "equal" }],
      }),
    );
    expect(r.people.map((p) => p.discount)).toEqual([5000, 5000, 0]);
  });

  it("caps an equal split at a person's subtotal", () => {
    const r = calculateBill(
      makeBill({
        people: people("A", "B", "C"),
        items: [
          item("x", 4000, ["A"]),
          item("y", 60000, ["B"]),
          item("z", 30000, ["C"]),
        ],
        discounts: [{ id: "d", value: fixed(30000), split: "equal" }],
      }),
    );
    expect(r.people.map((p) => p.discount)).toEqual([4000, 14000, 12000]);
    expect(person(r, "A").total).toBe(0);
  });

  it("combines proportional and equal discounts", () => {
    const r = calculateBill(
      makeBill({
        people: people("A", "B"),
        items: [item("x", 10000, ["A"]), item("y", 30000, ["B"])],
        discounts: [
          { id: "p", value: pct(5000) },
          { id: "e", value: fixed(10000), split: "equal" },
        ],
      }),
    );
    // 50% → A 5000, B 15000; then 10000 equal → 5000 each (A's last 5000 of room).
    expect(r.people.map((p) => p.discount)).toEqual([10000, 20000]);
    expect(r.total).toBe(10000);
  });

  it("never discounts more than the subtotal", () => {
    const r = calculateBill(
      warungX({
        discounts: [
          { id: "d1", value: fixed(100000) },
          { id: "d2", value: fixed(100000) },
        ],
        payers: [],
      }),
    );
    expect(r.discountLines).toEqual([
      { id: "d1", amount: 100000 },
      { id: "d2", amount: 40000 },
    ]);
    expect(r).toMatchObject({ discount: 140000, total: 0 });
    expect(r.issues).toContainEqual({
      type: "discountExceedsSubtotal",
      requested: 200000,
      applied: 140000,
    });
    expect(r.people.every((p) => p.total === 0)).toBe(true);
  });
});

describe("calculateBill: fully discounted bill with a fixed charge", () => {
  it("splits the charge by item subtotal instead of losing it", () => {
    const r = calculateBill(
      makeBill({
        people: people("A", "B"),
        items: [item("x", 10000, ["A"]), item("y", 30000, ["B"])],
        discounts: [{ id: "d", value: pct(10000) }],
        charges: [
          { id: "s", type: "service", value: fixed(4000) },
          { id: "t", type: "tax", value: pct(1000) },
        ],
        payers: [{ personId: "A", amount: 4400 }],
      }),
    );
    expect(r).toMatchObject({
      discount: 40000,
      service: 4000,
      tax: 400,
      total: 4400,
    });
    expect(totals(r)).toEqual({ A: 1100, B: 3300 });
    expect(r.unallocated).toBe(0);
    expect(r.settlement).toEqual([{ from: "B", to: "A", amount: 3300 }]);
  });

  it("leaves a charge unallocated only when nobody has items", () => {
    const r = calculateBill(
      makeBill({ charges: [{ id: "s", type: "service", value: fixed(1000) }] }),
    );
    expect(r.unallocated).toBe(1000);
  });
});

describe("calculateBill: payers & settlement (FR-17 – FR-20)", () => {
  it("supports several payers", () => {
    const r = calculateBill(
      warungX({
        payers: [
          { personId: "A", amount: 100000 },
          { personId: "D", amount: 61700 },
        ],
      }),
    );
    expect(r.issues).toEqual([]);
    expect(r.people.map((p) => p.balance)).toEqual([
      65350, -34650, -40425, 9725,
    ]);
    // Largest debtor C pays largest creditor A first; B covers the rest.
    expect(r.settlement).toEqual([
      { from: "B", to: "A", amount: 24925 },
      { from: "B", to: "D", amount: 9725 },
      { from: "C", to: "A", amount: 40425 },
    ]);
  });

  it("adds up several payments by the same person", () => {
    const r = calculateBill(
      warungX({
        payers: [
          { personId: "A", amount: 100000 },
          { personId: "A", amount: 61700 },
        ],
      }),
    );
    expect(person(r, "A").paid).toBe(161700);
    expect(r.issues).toEqual([]);
  });

  it("warns when payments don't add up and holds back the settlement", () => {
    const r = calculateBill(
      warungX({ payers: [{ personId: "A", amount: 160000 }] }),
    );
    expect(r.issues).toEqual([
      { type: "payerMismatch", paid: 160000, total: 161700, difference: -1700 },
    ]);
    expect(r.settlement).toEqual([]);
  });

  it("warns when nobody has paid yet", () => {
    const r = calculateBill(warungX({ payers: [] }));
    expect(r.issues).toEqual([
      { type: "payerMismatch", paid: 0, total: 161700, difference: -161700 },
    ]);
  });
});

describe("calculateBill: receipt check (FR-16)", () => {
  it("shows the difference from the receipt total", () => {
    const r = calculateBill(warungX({ receiptTotal: 162000 }));
    expect(r.issues).toEqual([
      {
        type: "receiptMismatch",
        receiptTotal: 162000,
        calculatedTotal: 161700,
        difference: 300,
      },
    ]);
  });

  it("is quiet when the receipt matches", () => {
    expect(calculateBill(warungX({ receiptTotal: 161700 })).issues).toEqual([]);
  });
});

describe("calculateBill: edge cases", () => {
  it("handles an empty bill", () => {
    const r = calculateBill(makeBill({ people: [] }));
    expect(r).toMatchObject({
      total: 0,
      people: [],
      settlement: [],
      issues: [],
      unallocated: 0,
    });
  });

  it("gives zero-amount people a zero total", () => {
    const r = calculateBill(
      warungX({ people: people("A", "B", "C", "D", "E") }),
    );
    expect(person(r, "E")).toMatchObject({ total: 0, balance: 0, items: [] });
    expect(r.settlement).toHaveLength(3);
  });
});

describe("calculateBill: malformed bills throw", () => {
  it.each<[string, Partial<Bill>]>([
    ["unknown currency", { currency: "XXX" }],
    ["duplicate person", { people: people("A", "A") }],
    ["unknown assignee", { items: [item("x", 1, ["Z"])] }],
    ["negative price", { items: [item("x", -1, ["A"])] }],
    ["fractional price", { items: [item("x", 1.5, ["A"])] }],
    ["zero quantity", { items: [item("x", 1, ["A"], 0)] }],
    ["fractional quantity", { items: [item("x", 1, ["A"], 1.5)] }],
    [
      "overflowing item total",
      { items: [item("x", Number.MAX_SAFE_INTEGER, ["A"], 2)] },
    ],
    [
      "fractional basis points",
      { charges: [{ id: "c", type: "tax", value: pct(10.5) }] },
    ],
    [
      "negative fixed charge",
      { charges: [{ id: "c", type: "service", value: fixed(-1) }] },
    ],
    ["negative discount", { discounts: [{ id: "d", value: fixed(-1) }] }],
    ["unknown payer", { payers: [{ personId: "Z", amount: 1 }] }],
    ["negative payment", { payers: [{ personId: "A", amount: -1 }] }],
    ["fractional receipt total", { receiptTotal: 1.5 }],
  ])("%s", (_, over) => {
    expect(() => calculateBill(makeBill(over))).toThrow(RangeError);
  });
});

// ---- property tests (FR-40, NFR-9) ----

/** Small seeded PRNG so failures are reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomBill(seed: number): Bill {
  const rnd = mulberry32(seed);
  const int = (lo: number, hi: number) =>
    lo + Math.floor(rnd() * (hi - lo + 1));
  const ps = people(...Array.from({ length: int(1, 8) }, (_, i) => `P${i}`));
  const items = Array.from({ length: int(1, 15) }, (_, i) => {
    const who = ps.filter(() => rnd() < 0.4).map((p) => p.id);
    return item(
      `I${i}`,
      int(0, 500000),
      who.length ? who : [ps[int(0, ps.length - 1)].id],
      int(1, 5),
    );
  });
  const value = (maxFixed: number): AdjustmentValue =>
    rnd() < 0.5 ? pct(int(0, 2500)) : fixed(int(0, maxFixed));
  const bill = makeBill({
    currency: rnd() < 0.5 ? "IDR" : "USD",
    people: ps,
    items,
    discounts: Array.from({ length: int(0, 2) }, (_, i) => ({
      id: `D${i}`,
      value: value(300000),
      split: rnd() < 0.5 ? ("equal" as const) : ("proportional" as const),
    })),
    charges: Array.from({ length: int(0, 3) }, (_, i) => ({
      id: `C${i}`,
      type: rnd() < 0.5 ? ("service" as const) : ("tax" as const),
      value: value(50000),
    })),
    taxOnSubtotalOnly: rnd() < 0.5,
  });
  const total = calculateBill(bill).total;
  const payer = ps[int(0, ps.length - 1)].id;
  const split = int(0, total);
  return {
    ...bill,
    payers: [
      { personId: payer, amount: split },
      { personId: ps[0].id, amount: total - split },
    ],
  };
}

describe("calculateBill: properties over 1000 random bills", () => {
  it("always adds up exactly and settles everyone", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const bill = randomBill(seed);
      const r = calculateBill(bill);
      const ctx = `seed ${seed}`;

      expect(r.unallocated, ctx).toBe(0);
      expect(sum(r.people.map((p) => p.total)), ctx).toBe(r.total);
      expect(r.total, ctx).toBe(r.subtotal - r.discount + r.service + r.tax);
      expect(sum(r.discountLines.map((l) => l.amount)), ctx).toBe(r.discount);
      expect(sum(r.chargeLines.map((l) => l.amount)), ctx).toBe(
        r.service + r.tax,
      );
      expect(
        r.issues.filter((i) => i.type !== "discountExceedsSubtotal"),
        ctx,
      ).toEqual([]);

      for (const p of r.people) {
        expect(p.total, ctx).toBeGreaterThanOrEqual(0);
        expect(p.discount, ctx).toBeLessThanOrEqual(p.itemsSubtotal);
        expect(p.total, ctx).toBe(
          p.itemsSubtotal - p.discount + p.service + p.tax,
        );
      }
      for (const it of bill.items) {
        const shares = r.people.flatMap((p) =>
          p.items.filter((s) => s.itemId === it.id),
        );
        expect(sum(shares.map((s) => s.amount)), ctx).toBe(
          it.unitPrice * it.quantity,
        );
        expect(Math.max(...shares.map((s) => s.amount)) - Math.min(...shares.map((s) => s.amount)), ctx).toBeLessThanOrEqual(1); // prettier-ignore
      }

      // Applying the settlement leaves everyone square, in ≤ n − 1 transfers.
      const left = new Map(r.people.map((p) => [p.personId, p.balance]));
      for (const t of r.settlement) {
        expect(t.amount, ctx).toBeGreaterThan(0);
        left.set(t.from, left.get(t.from)! + t.amount);
        left.set(t.to, left.get(t.to)! - t.amount);
      }
      expect(
        [...left.values()].every((b) => b === 0),
        ctx,
      ).toBe(true);
      expect(r.settlement.length, ctx).toBeLessThanOrEqual(
        Math.max(0, r.people.length - 1),
      );
    }
  });
});

describe("calculateBill: performance (NFR-8)", () => {
  it("handles 30 people × 100 items quickly", () => {
    const ps = people(...Array.from({ length: 30 }, (_, i) => `P${i}`));
    const bill = makeBill({
      people: ps,
      items: Array.from({ length: 100 }, (_, i) =>
        item(
          `I${i}`,
          12345 + i,
          ps.filter((_, j) => (i + j) % 4 === 0).map((p) => p.id),
          1 + (i % 3),
        ),
      ),
      discounts: [{ id: "d", value: fixed(50000), split: "equal" }],
      charges: [
        { id: "s", type: "service", value: pct(500) },
        { id: "t", type: "tax", value: pct(1100) },
      ],
    });
    const start = performance.now();
    for (let i = 0; i < 10; i++) calculateBill(bill);
    expect((performance.now() - start) / 10).toBeLessThan(20);
  });
});
