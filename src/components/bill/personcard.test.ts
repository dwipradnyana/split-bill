import { describe, expect, it } from "vitest";
import type { Item, PersonResult } from "@/lib/calc";
import { breakdown } from "./PersonCard";

const items = new Map<string, Item>([
  [
    "i1",
    { id: "i1", name: "Nasi", unitPrice: 50000, quantity: 1, assignedTo: [] },
  ],
]);
const money = (n: number) => `IDR ${n}`;

function person(over: Partial<PersonResult>): PersonResult {
  return {
    personId: "a",
    items: [{ itemId: "i1", amount: 25000, sharedBy: 2 }],
    itemsSubtotal: 25000,
    discount: 0,
    service: 0,
    tax: 0,
    total: 25000,
    paid: 0,
    balance: -25000,
    ...over,
  } as PersonResult;
}

describe("breakdown (FR-22)", () => {
  it("shows the item subtotal before discount, service and tax", () => {
    const lines = breakdown(
      person({ discount: 2500, service: 1125, tax: 2363, total: 25988 }),
      items,
      money,
    );
    expect(lines.map((l) => l.label)).toEqual([
      "Nasi ½",
      "Subtotal",
      "Discount",
      "Service",
      "Tax",
    ]);
    expect(lines[1].amount).toBe("IDR 25000");
  });
});
