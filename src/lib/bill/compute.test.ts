import { describe, expect, it } from "vitest";
import {
  computeBill,
  createBill,
  isBlankBill,
  resumeStep,
  type StoredBill,
} from ".";

const bill = (over: Partial<StoredBill> = {}): StoredBill => ({
  ...createBill({ id: "b", now: 0, date: "2026-11-20", currency: "IDR" }),
  people: [
    { id: "a", name: "Ayu" },
    { id: "b", name: "Budi" },
  ],
  items: [
    {
      id: "i",
      name: "Nasi",
      unitPrice: 50000,
      quantity: 1,
      assignedTo: ["a", "b"],
    },
  ],
  ...over,
});

describe("computeBill", () => {
  it("defaults to the first person paying the whole total", () => {
    const r = computeBill(bill());
    expect(r.issues).toEqual([]);
    expect(r.settlement).toEqual([{ from: "b", to: "a", amount: 25000 }]);
  });

  it("uses the chosen single payer", () => {
    const r = computeBill(bill({ payment: { kind: "single", personId: "b" } }));
    expect(r.settlement).toEqual([{ from: "a", to: "b", amount: 25000 }]);
  });

  it("uses split payments as entered", () => {
    const r = computeBill(
      bill({
        payment: { kind: "split", payers: [{ personId: "a", amount: 10000 }] },
      }),
    );
    expect(r.issues).toContainEqual(
      expect.objectContaining({ type: "payerMismatch" }),
    );
  });

  it("works with nobody on the bill yet", () => {
    const r = computeBill(bill({ people: [], items: [] }));
    expect(r.total).toBe(0);
  });
});

describe("resumeStep", () => {
  it("picks up where the bill was left", () => {
    expect(resumeStep(bill({ people: [] }))).toBe("setup");
    expect(resumeStep(bill({ items: [] }))).toBe("items");
    expect(
      resumeStep(
        bill({
          items: [
            { id: "i", name: "x", unitPrice: 1, quantity: 1, assignedTo: [] },
          ],
        }),
      ),
    ).toBe("items");
    expect(resumeStep(bill())).toBe("summary");
  });
});

describe("isBlankBill (empty drafts are dropped)", () => {
  const blank = createBill({
    id: "x",
    now: 0,
    date: "2026-11-20",
    currency: "IDR",
  });

  it("is true for a bill nobody filled in", () => {
    expect(isBlankBill(blank)).toBe(true);
  });

  it("is false once anything was entered or shared", () => {
    const filled: Partial<StoredBill>[] = [
      { title: "Lunch" },
      { people: [{ id: "a", name: "Ayu" }] },
      { items: bill().items },
      {
        charges: [
          {
            id: "c",
            type: "tax",
            value: { kind: "percent", basisPoints: 1000 },
          },
        ],
      },
      {
        discounts: [
          {
            id: "d",
            value: { kind: "fixed", amount: 1000 },
            split: "proportional",
          },
        ],
      },
      { receiptTotal: 50000 },
      { fromReceipt: { items: 0 } },
      { published: { slug: "s" } as StoredBill["published"] },
    ];
    for (const over of filled) {
      expect(isBlankBill({ ...blank, ...over }), JSON.stringify(over)).toBe(
        false,
      );
    }
  });
});
