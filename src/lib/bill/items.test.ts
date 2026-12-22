import { describe, expect, it } from "vitest";
import {
  addItem,
  itemsSubtotal,
  parseItemDraft,
  removedItem,
  removeItem,
  restoreItem,
  toggleAssignment,
  toggleEveryone,
  unassignedItems,
  updateItem,
} from "./items";
import { createBill, type StoredBill } from "./model";

function base(): StoredBill {
  return {
    ...createBill({ id: "b", now: 1, date: "2026-11-22", currency: "IDR" }),
    people: [
      { id: "a", name: "Ayu" },
      { id: "b", name: "Budi" },
      { id: "c", name: "Citra" },
    ],
  };
}

describe("parseItemDraft", () => {
  it("parses name, price and quantity", () => {
    expect(
      parseItemDraft(
        { name: " Nasi  Goreng ", price: "35.000", quantity: "2" },
        "IDR",
      ),
    ).toEqual({
      ok: true,
      item: { name: "Nasi Goreng", unitPrice: 35000, quantity: 2 },
    });
  });
  it("defaults quantity to 1", () => {
    const r = parseItemDraft(
      { name: "Tea", price: "3.50", quantity: "" },
      "USD",
    );
    expect(r).toEqual({
      ok: true,
      item: { name: "Tea", unitPrice: 350, quantity: 1 },
    });
  });
  it("reports the bad field", () => {
    expect(
      parseItemDraft({ name: "", price: "1", quantity: "1" }, "USD"),
    ).toEqual({ ok: false, field: "name" });
    expect(
      parseItemDraft({ name: "x", price: "abc", quantity: "1" }, "USD"),
    ).toEqual({ ok: false, field: "price" });
    expect(
      parseItemDraft({ name: "x", price: "1", quantity: "0" }, "USD"),
    ).toEqual({ ok: false, field: "quantity" });
    expect(
      parseItemDraft({ name: "x", price: "1", quantity: "1.5" }, "USD"),
    ).toEqual({ ok: false, field: "quantity" });
  });
  it("rejects a total too large to hold exactly", () => {
    expect(
      parseItemDraft(
        { name: "x", price: "9007199254740991", quantity: "2" },
        "IDR",
      ),
    ).toEqual({ ok: false, field: "price" });
  });
});

describe("item editing", () => {
  it("adds, updates, removes and sums", () => {
    let b = addItem(base(), {
      id: "i1",
      name: "A",
      unitPrice: 1000,
      quantity: 2,
    });
    b = addItem(b, { id: "i2", name: "B", unitPrice: 500, quantity: 1 });
    expect(itemsSubtotal(b)).toBe(2500);
    expect(unassignedItems(b)).toHaveLength(2);
    b = updateItem(b, "i2", { name: "B2", unitPrice: 700, quantity: 1 });
    expect(b.items[1]).toMatchObject({ name: "B2", unitPrice: 700 });
    b = removeItem(b, "i1");
    expect(b.items.map((i) => i.id)).toEqual(["i2"]);
  });
});

describe("assignment", () => {
  const withItem = () =>
    addItem(base(), { id: "i", name: "A", unitPrice: 1, quantity: 1 });

  it("toggles a person on and off, keeping people order", () => {
    let b = toggleAssignment(withItem(), "i", "c");
    b = toggleAssignment(b, "i", "a");
    expect(b.items[0].assignedTo).toEqual(["a", "c"]);
    b = toggleAssignment(b, "i", "c");
    expect(b.items[0].assignedTo).toEqual(["a"]);
  });
  it("Everyone selects all, then clears", () => {
    let b = toggleEveryone(withItem(), "i");
    expect(b.items[0].assignedTo).toEqual(["a", "b", "c"]);
    b = toggleEveryone(b, "i");
    expect(b.items[0].assignedTo).toEqual([]);
  });
  it("Everyone fills the rest when some are selected", () => {
    let b = toggleAssignment(withItem(), "i", "b");
    b = toggleEveryone(b, "i");
    expect(b.items[0].assignedTo).toEqual(["a", "b", "c"]);
  });
});

describe("assign while adding (assign-on-add design)", () => {
  const nasi = { id: "i1", name: "Nasi", unitPrice: 40000, quantity: 1 };

  it("addItem keeps the given assignedTo", () => {
    const b = addItem(base(), { ...nasi, assignedTo: ["a", "b"] });
    expect(b.items[0].assignedTo).toEqual(["a", "b"]);
  });

  it("addItem defaults to unassigned", () => {
    expect(addItem(base(), nasi).items[0].assignedTo).toEqual([]);
  });

  it("addItem drops unknown ids and duplicates, in people order", () => {
    const b = addItem(base(), { ...nasi, assignedTo: ["c", "zz", "a", "c"] });
    expect(b.items[0].assignedTo).toEqual(["a", "c"]);
  });

  it("updateItem replaces assignedTo when given and keeps it when not", () => {
    const start = addItem(base(), { ...nasi, assignedTo: ["a"] });
    const fields = { name: "Nasi", unitPrice: 40000, quantity: 2 };
    expect(updateItem(start, "i1", fields).items[0].assignedTo).toEqual(["a"]);
    expect(
      updateItem(start, "i1", { ...fields, assignedTo: ["b"] }).items[0]
        .assignedTo,
    ).toEqual(["b"]);
  });
});

describe("undoing a deleted item", () => {
  const three = () =>
    ["i1", "i2", "i3"].reduce(
      (b, id) =>
        addItem(b, {
          id,
          name: id,
          unitPrice: 1000,
          quantity: 1,
          assignedTo: ["a", "b"],
        }),
      base(),
    );

  it("puts the item back in its place", () => {
    const b = three();
    const removed = removedItem(b, "i2")!;
    expect(restoreItem(removeItem(b, "i2"), removed)).toEqual(b);
  });

  it("does nothing twice, and knows a missing item", () => {
    const b = three();
    expect(restoreItem(b, removedItem(b, "i2")!)).toBe(b);
    expect(removedItem(b, "nope")).toBeNull();
  });

  it("leaves out people who are no longer on the bill", () => {
    const b = three();
    const removed = removedItem(b, "i1")!;
    const later = removeItem(b, "i1");
    const back = restoreItem(
      { ...later, people: later.people.filter((p) => p.id !== "a") },
      removed,
    );
    expect(back.items[0].assignedTo).toEqual(["b"]);
  });

  it("brings back paid marks the delete dropped", () => {
    const paid = [{ from: "b", to: "a", amount: 1500 }];
    const b = { ...three(), paid };
    const removed = removedItem(b, "i3")!;
    const later = removeItem(b, "i3");
    delete later.paid;
    expect(restoreItem(later, removed).paid).toEqual(paid);
  });
});
