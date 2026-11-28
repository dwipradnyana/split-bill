import { describe, expect, it } from "vitest";
import {
  addPerson,
  assignmentCount,
  changeCurrency,
  createBill,
  displayTitle,
  duplicateBill,
  formatBillDate,
  initial,
  nameKey,
  normalizeName,
  recordFriend,
  removePerson,
  renameFriend,
  renamePerson,
  sortFriends,
  suggestFriends,
  toIsoDate,
  type Friend,
  type StoredBill,
} from ".";

const base = () =>
  createBill({ id: "b1", now: 1000, date: "2026-11-20", currency: "IDR" });

function withPeople(...names: string[]): StoredBill {
  return names.reduce((bill, name) => {
    const r = addPerson(bill, name, name.toLowerCase());
    if (!r.ok) throw new Error(r.reason);
    return r.bill;
  }, base());
}

describe("names (decision 4)", () => {
  it("trims and collapses spaces", () => {
    expect(normalizeName("  Budi   Santoso ")).toBe("Budi Santoso");
    expect(nameKey(" BUDI ")).toBe("budi");
    expect(initial(" citra")).toBe("C");
    expect(initial("  ")).toBe("?");
  });
});

describe("dates and titles (FR-1)", () => {
  it("formats bill dates and falls back to 'Bill <date>'", () => {
    expect(formatBillDate("2026-11-20")).toBe("20 Nov 2026");
    expect(displayTitle({ title: "", date: "2026-11-20" })).toBe(
      "Bill 20 Nov 2026",
    );
    expect(displayTitle({ title: "  Dinner ", date: "2026-11-20" })).toBe(
      "Dinner",
    );
    expect(toIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("creates an empty bill with the owner as default payer", () => {
    expect(base()).toMatchObject({
      title: "",
      currency: "IDR",
      people: [],
      payment: { kind: "single", personId: null },
      createdAt: 1000,
      updatedAt: 1000,
    });
    expect(() =>
      createBill({ id: "x", now: 0, date: "2026-11-20", currency: "XXX" }),
    ).toThrow(RangeError);
  });

  it("duplicates under a new id", () => {
    const copy = duplicateBill(withPeople("Ayu"), "b2", 2000);
    expect(copy).toMatchObject({
      id: "b2",
      title: "Bill 20 Nov 2026 (copy)",
      createdAt: 2000,
    });
    expect(copy.people).toEqual([{ id: "ayu", name: "Ayu", animal: "fox" }]);
  });

  it("does not copy the original's view link or owner token (FR-38)", () => {
    const shared = {
      ...withPeople("Ayu"),
      published: {
        slug: "AbCdEfGhIj",
        token: "secret",
        publishedAt: 1,
        updatedAt: 1,
        expiresAt: 2,
        contentHash: "h",
      },
    };
    const copy = duplicateBill(shared, "b2", 2000);
    expect(copy.published).toBeUndefined();
    expect(shared.published.token).toBe("secret");
  });
});

describe("people (FR-3)", () => {
  it("adds people with unique, case-insensitive names", () => {
    const bill = withPeople("Ayu", "Budi");
    expect(bill.people.map((p) => p.name)).toEqual(["Ayu", "Budi"]);
    expect(addPerson(bill, " budi ", "x")).toEqual({
      ok: false,
      reason: "duplicate",
    });
    expect(addPerson(bill, "   ", "x")).toEqual({ ok: false, reason: "empty" });
  });

  it("renames, allowing a case change of the same person", () => {
    const bill = withPeople("Ayu", "Budi");
    const r = renamePerson(bill, "ayu", "AYU");
    expect(r.ok && r.bill.people[0].name).toBe("AYU");
    expect(renamePerson(bill, "ayu", "budi")).toEqual({
      ok: false,
      reason: "duplicate",
    });
    expect(renamePerson(bill, "ayu", "")).toEqual({
      ok: false,
      reason: "empty",
    });
  });

  it("removes a person and unassigns them everywhere", () => {
    const bill: StoredBill = {
      ...withPeople("Ayu", "Budi"),
      items: [
        {
          id: "i",
          name: "Nasi",
          unitPrice: 100,
          quantity: 1,
          assignedTo: ["ayu", "budi"],
        },
      ],
      payment: { kind: "single", personId: "ayu" },
    };
    expect(assignmentCount(bill, "ayu")).toBe(1);
    const r = removePerson(bill, "ayu");
    expect(r.people.map((p) => p.id)).toEqual(["budi"]);
    expect(r.items[0].assignedTo).toEqual(["budi"]);
    expect(r.payment).toEqual({ kind: "single", personId: null });

    expect(removePerson(bill, "budi").payment).toEqual({
      kind: "single",
      personId: "ayu",
    });
    const split: StoredBill = {
      ...bill,
      payment: {
        kind: "split",
        payers: [
          { personId: "ayu", amount: 50 },
          { personId: "budi", amount: 50 },
        ],
      },
    };
    expect(removePerson(split, "ayu").payment).toEqual({
      kind: "split",
      payers: [{ personId: "budi", amount: 50 }],
    });
  });
});

describe("changeCurrency", () => {
  const bill: StoredBill = {
    ...withPeople("Ayu"),
    items: [
      {
        id: "i",
        name: "x",
        unitPrice: 50000,
        quantity: 1,
        assignedTo: ["ayu"],
      },
    ],
    charges: [
      { id: "s", type: "service", value: { kind: "fixed", amount: 5000 } },
      { id: "t", type: "tax", value: { kind: "percent", basisPoints: 1000 } },
    ],
    discounts: [{ id: "d", value: { kind: "fixed", amount: 1000 } }],
    payment: { kind: "split", payers: [{ personId: "ayu", amount: 56000 }] },
    receiptTotal: 56000,
  };

  it("keeps the typed numbers when adding decimals", () => {
    const usd = changeCurrency(bill, "USD");
    expect(usd.currency).toBe("USD");
    expect(usd.items[0].unitPrice).toBe(5000000);
    expect(usd.charges[0].value).toEqual({ kind: "fixed", amount: 500000 });
    expect(usd.charges[1].value).toEqual({
      kind: "percent",
      basisPoints: 1000,
    });
    expect(usd.discounts[0].value).toEqual({ kind: "fixed", amount: 100000 });
    expect(usd.payment).toEqual({
      kind: "split",
      payers: [{ personId: "ayu", amount: 5600000 }],
    });
    expect(usd.receiptTotal).toBe(5600000);
  });

  it("rounds half up when dropping decimals", () => {
    const usd: StoredBill = {
      ...bill,
      currency: "USD",
      items: [{ ...bill.items[0], unitPrice: 1250 }],
      payment: { kind: "single", personId: null },
      receiptTotal: null,
    };
    const jpy = changeCurrency(usd, "JPY");
    expect(jpy.items[0].unitPrice).toBe(13);
    expect(jpy.payment).toEqual({ kind: "single", personId: null });
    expect(jpy.receiptTotal).toBeNull();
  });

  it("refuses amounts that would overflow", () => {
    const huge = {
      ...bill,
      items: [{ ...bill.items[0], unitPrice: Number.MAX_SAFE_INTEGER }],
    };
    expect(() => changeCurrency(huge, "KWD")).toThrow(RangeError);
  });
});

describe("saved friends (FR-4 – FR-6)", () => {
  const friends: Friend[] = [
    { id: "1", name: "Eka", uses: 1, lastUsed: 50 },
    { id: "2", name: "Budi", uses: 3, lastUsed: 10 },
    { id: "3", name: "Fajar", uses: 1, lastUsed: 90 },
    { id: "4", name: "Adi", uses: 1, lastUsed: 90 },
  ];

  it("sorts most-used, then most recent, then by name", () => {
    expect(sortFriends(friends).map((f) => f.name)).toEqual([
      "Budi",
      "Adi",
      "Fajar",
      "Eka",
    ]);
  });

  it("suggests friends not on the bill, filtered by the typed text", () => {
    expect(suggestFriends(friends, ["budi"], "").map((f) => f.name)).toEqual([
      "Adi",
      "Fajar",
      "Eka",
    ]);
    expect(suggestFriends(friends, [], " DI ").map((f) => f.name)).toEqual([
      "Budi",
      "Adi",
    ]);
  });

  it("records a new or returning name", () => {
    expect(recordFriend(friends, " budi ", 99, () => "x")).toEqual({
      id: "2",
      name: "Budi",
      uses: 4,
      lastUsed: 99,
    });
    expect(recordFriend(friends, "Gita", 99, () => "x")).toEqual({
      id: "x",
      name: "Gita",
      uses: 1,
      lastUsed: 99,
    });
    expect(recordFriend(friends, " ", 99, () => "x")).toBeNull();
  });

  it("renames with the same uniqueness rules", () => {
    expect(renameFriend(friends, "1", "Eka Putri")).toEqual({
      ok: true,
      friend: { id: "1", name: "Eka Putri", uses: 1, lastUsed: 50 },
    });
    expect(renameFriend(friends, "1", "BUDI")).toEqual({
      ok: false,
      reason: "duplicate",
    });
    expect(renameFriend(friends, "1", "")).toEqual({
      ok: false,
      reason: "empty",
    });
    expect(() => renameFriend(friends, "nope", "Zed")).toThrow(RangeError);
  });
});
