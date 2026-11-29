import { describe, expect, it } from "vitest";
import { createBill, type StoredBill } from "@/lib/bill";
import { receiptNotice } from "./receiptNotice";

const base = createBill({
  id: "b",
  now: 0,
  date: "2026-11-29",
  currency: "IDR",
});
const item = (id: string) => ({
  id,
  name: id,
  unitPrice: 1000,
  quantity: 1,
  assignedTo: [],
});
const scanned = (over: Partial<StoredBill>): StoredBill => ({
  ...base,
  items: [item("a"), item("b")],
  fromReceipt: { items: 2 },
  ...over,
});

describe("receiptNotice (FR-47)", () => {
  it("lists everything the receipt filled in", () => {
    expect(
      receiptNotice(
        scanned({
          title: "Warung X",
          charges: [
            { id: "s", type: "service", value: { kind: "fixed", amount: 1 } },
            { id: "t", type: "tax", value: { kind: "fixed", amount: 1 } },
          ],
          discounts: [
            {
              id: "d",
              value: { kind: "fixed", amount: 1 },
              split: "proportional",
            },
          ],
        }),
      ),
    ).toBe(
      "Filled in from your receipt: title, 2 items, service, tax and a discount.",
    );
  });

  it("names only the items when that's all there was", () => {
    expect(receiptNotice(scanned({}))).toBe(
      "Filled in from your receipt: 2 items.",
    );
    expect(
      receiptNotice(scanned({ items: [item("a")], fromReceipt: { items: 1 } })),
    ).toBe("Filled in from your receipt: 1 item.");
  });

  it("is null for a bill that didn't come from a receipt", () => {
    expect(receiptNotice(base)).toBeNull();
  });
});
