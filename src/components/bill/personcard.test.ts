import { describe, expect, it } from "vitest";
import type { Item, PersonResult, Transfer } from "@/lib/calc";
import { balanceText, paidSoFarText, payersText, payText } from "./notes";
import { breakdown, rewardFor } from "./PersonCard";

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

describe("balanceText (FR-19, FR-54)", () => {
  const text = (paid: number, balance: number, settled = 0) =>
    balanceText(person({ paid, balance }), money, settled);

  it("says what is owed or comes back", () => {
    expect(text(0, -25000)).toBe("Owes IDR 25000");
    expect(text(5000, -20000)).toBe("Owes IDR 20000 more");
    expect(text(90000, 65000)).toBe("Gets back IDR 65000");
    expect(text(25000, 0)).toBe("All square");
    expect(text(0, 0)).toBe("All square");
  });

  it("follows transfers marked paid", () => {
    expect(text(0, -25000, 10000)).toBe("Still owes IDR 15000");
    expect(text(0, -25000, 25000)).toBe("All settled");
    expect(text(90000, 65000, 25000)).toBe("Still gets back IDR 40000");
    expect(text(90000, 65000, 65000)).toBe("All settled");
  });
});

describe("payText (FR-20, FR-22)", () => {
  const name = (id: string) => ({ a: "Ayu", b: "Budi", c: "Citra" })[id] ?? "?";
  const b = (over: Partial<PersonResult> = {}) =>
    person({ personId: "b", ...over });
  const text = (
    who: PersonResult,
    settlement: Transfer[],
    paid: Transfer[] = [],
    voice: "you" | "they" = "they",
  ) => payText(who, { settlement, paid, name, money, voice });
  const toAyu = { from: "b", to: "a", amount: 25000 };

  it("names who to pay; the amount is the share shown beside it", () => {
    expect(text(b(), [toAyu])).toBe("Pays Ayu");
    expect(text(b(), [toAyu], [], "you")).toBe("Pay Ayu");
  });

  it("adds amounts when they differ from the share", () => {
    const part = { ...toAyu, amount: 20000 };
    expect(text(b({ paid: 5000, balance: -20000 }), [part])).toBe(
      "Pays Ayu IDR 20000",
    );
    const two = [
      { ...toAyu, amount: 15000 },
      { from: "b", to: "c", amount: 10000 },
    ];
    expect(text(b(), two)).toBe("Pays Ayu IDR 15000 and Citra IDR 10000");
    expect(text(b(), two, [two[0]])).toBe("Pays Citra IDR 10000");
  });

  it("says when it is paid, and what the payer still gets", () => {
    expect(text(b(), [toAyu], [toAyu])).toBe("Paid Ayu ✓");
    const ayu = person({ paid: 50000, balance: 25000 });
    expect(text(ayu, [toAyu])).toBe("Gets back IDR 25000");
    expect(text(ayu, [toAyu], [toAyu])).toBe("All settled");
    expect(text(b({ balance: 0 }), [])).toBe("All square");
  });

  it("only says what is certain while payments don't add up", () => {
    expect(paidSoFarText(person({ paid: 5000 }), money)).toBe("Paid IDR 5000");
    expect(paidSoFarText(person({}), money)).toBe("Hasn't paid yet");
  });

  it("says who paid the bill", () => {
    const pay = (...ids: string[]) =>
      ids.map((personId) => ({ personId, amount: 1000 }));
    expect(payersText(pay("a"), name, 3, false)).toBe("Ayu paid");
    expect(payersText(pay("a", "b"), name, 3, false)).toBe("Ayu and Budi paid");
    expect(payersText(pay("a", "b", "c"), name, 3, false)).toBe(
      "3 people paid",
    );
    expect(payersText(pay("a"), name, 3, true)).toBe("3 people");
  });

  it("gives a crown to who paid, a party hat once paid back", () => {
    expect(rewardFor(person({ paid: 1 }), [toAyu], undefined)).toBe("crown");
    expect(rewardFor(b(), [toAyu], [])).toBeUndefined();
    expect(rewardFor(b(), [toAyu], [toAyu])).toBe("party");
    expect(rewardFor(b({ balance: 0 }), [], [])).toBeUndefined();
  });
});
