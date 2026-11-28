import { describe, expect, it } from "vitest";
import { computeBill } from "../bill";
import { toSnapshot } from "../publish/snapshot";
import { parseScanReply, type ScanDraft } from "./draft";
import { WORKED_REPLY } from "./fixtures";
import { billFromDraft, draftCheck, rowsToItems, toRows } from "./review";

const worked = (): ScanDraft => parseScanReply(WORKED_REPLY, "IDR")!;

function counter() {
  let n = 0;
  return () => `id${++n}`;
}

const opts = () => ({
  id: "bill1",
  now: 1000,
  today: "2026-11-29",
  newId: counter(),
});

describe("billFromDraft (FR-47)", () => {
  it("fills title, date, currency, unassigned items, extras and receipt total", () => {
    const bill = billFromDraft(worked(), opts());
    expect(bill.id).toBe("bill1");
    expect(bill.title).toBe("Warung X");
    expect(bill.date).toBe("2026-11-20");
    expect(bill.currency).toBe("IDR");
    expect(bill.people).toEqual([]);
    expect(bill.items).toHaveLength(4);
    expect(bill.items.every((i) => i.assignedTo.length === 0)).toBe(true);
    expect(bill.items[3]).toMatchObject({
      name: "Es Teh",
      quantity: 4,
      unitPrice: 5000,
    });
    expect(bill.charges.map((c) => [c.type, c.value])).toEqual([
      ["service", { kind: "percent", basisPoints: 500 }],
      ["tax", { kind: "percent", basisPoints: 1000 }],
    ]);
    expect(bill.taxOnSubtotalOnly).toBe(false);
    expect(bill.receiptTotal).toBe(161700);
    expect(bill.fromReceipt).toEqual({ items: 4 });
    expect(computeBill(bill).total).toBe(161700);
    expect(new Set(bill.items.map((i) => i.id)).size).toBe(4);
  });

  it("uses today when no date was printed", () => {
    const bill = billFromDraft({ ...worked(), date: null }, opts());
    expect(bill.date).toBe("2026-11-29");
  });

  it("taxes the subtotal only when that matches the printed tax", () => {
    const draft = { ...worked(), tax: { amount: 14000, basisPoints: 1000 } };
    const bill = billFromDraft(draft, opts());
    expect(bill.taxOnSubtotalOnly).toBe(true);
    expect(computeBill(bill).tax).toBe(14000);
  });

  it("uses fixed amounts when no % was printed, and keeps discount labels", () => {
    const draft: ScanDraft = {
      ...worked(),
      service: { amount: 7000 },
      tax: null,
      discounts: [{ label: "Member", amount: 10000 }, { amount: 500 }],
    };
    const bill = billFromDraft(draft, opts());
    expect(bill.charges).toHaveLength(1);
    expect(bill.charges[0].value).toEqual({ kind: "fixed", amount: 7000 });
    expect(bill.discounts.map((d) => [d.label, d.value, d.split])).toEqual([
      ["Member", { kind: "fixed", amount: 10000 }, "proportional"],
      [undefined, { kind: "fixed", amount: 500 }, "proportional"],
    ]);
  });

  it("keeps the printed amount when the printed % can't produce it", () => {
    const draft: ScanDraft = {
      ...worked(),
      service: { amount: 7000, basisPoints: 5 },
      tax: { amount: 14700, basisPoints: 1100 },
    };
    const bill = billFromDraft(draft, opts());
    expect(bill.charges.map((c) => c.value)).toEqual([
      { kind: "fixed", amount: 7000 },
      { kind: "fixed", amount: 14700 },
    ]);
    expect(computeBill(bill).total).toBe(161700);
  });

  it("is never published with its receipt marker", () => {
    const s = toSnapshot(billFromDraft(worked(), opts()));
    expect(s).not.toHaveProperty("fromReceipt");
  });
});

describe("draftCheck (FR-46)", () => {
  it("matches the printed total", () => {
    expect(draftCheck(worked())).toEqual({
      itemsTotal: 140000,
      total: 161700,
      difference: 0,
    });
  });

  it("reports how much lower the app total is", () => {
    const d = worked();
    const without = { ...d, items: d.items.filter((i) => i.name !== "Sate") };
    expect(draftCheck(without).difference).toBe(40000);
  });

  it("has no difference without a printed total", () => {
    expect(draftCheck({ ...worked(), total: null }).difference).toBeNull();
  });
});

describe("review rows (FR-45)", () => {
  it("round-trips the draft items", () => {
    const rows = toRows(worked(), counter());
    expect(rows[3]).toEqual({
      key: "id4",
      name: "Es Teh",
      quantity: "4",
      price: "5000",
      unsure: "quantity",
    });
    expect(rowsToItems(rows, "IDR")).toEqual({
      ok: true,
      items: worked().items.map(({ name, quantity, unitPrice }) => ({
        name,
        quantity,
        unitPrice,
      })),
    });
  });

  it("parses typed prices and flags bad rows", () => {
    const r = rowsToItems(
      [
        { key: "a", name: "Sate", quantity: "1", price: "40.000" },
        { key: "b", name: "Teh", quantity: "1", price: "x" },
        { key: "c", name: "Kopi", quantity: "0", price: "1000" },
        { key: "d", name: "", quantity: "1", price: "1000" },
        { key: "e", name: " ", quantity: "", price: "" },
      ],
      "IDR",
    );
    expect(r).toEqual({ ok: false, badKeys: ["b", "c", "d"] });
    expect(
      rowsToItems(
        [{ key: "a", name: "Sate", quantity: "", price: "40.000" }],
        "IDR",
      ),
    ).toEqual({
      ok: true,
      items: [{ name: "Sate", quantity: 1, unitPrice: 40000 }],
    });
  });
});
