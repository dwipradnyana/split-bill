import { describe, expect, it } from "vitest";
import { settle, type Balance } from "./settle";

const b = (entries: Record<string, number>): Balance[] =>
  Object.entries(entries).map(([personId, balance]) => ({ personId, balance }));

describe("settle (FR-20)", () => {
  it("everyone pays the single payer, in list order", () => {
    expect(settle(b({ A: 127050, B: -34650, C: -40425, D: -51975 }))).toEqual([
      { from: "B", to: "A", amount: 34650 },
      { from: "C", to: "A", amount: 40425 },
      { from: "D", to: "A", amount: 51975 },
    ]);
  });

  it("handles two payers with at most n − 1 transfers", () => {
    const t = settle(b({ A: 60, B: 40, C: -50, D: -50 }));
    expect(t).toEqual([
      { from: "C", to: "A", amount: 50 },
      { from: "D", to: "A", amount: 10 },
      { from: "D", to: "B", amount: 40 },
    ]);
  });

  it("matches exact pairs in one transfer each", () => {
    expect(settle(b({ A: 30, B: -30, C: 20, D: -20 }))).toEqual([
      { from: "B", to: "A", amount: 30 },
      { from: "D", to: "C", amount: 20 },
    ]);
  });

  it("returns nothing when everyone is square", () => {
    expect(settle(b({ A: 0, B: 0 }))).toEqual([]);
    expect(settle([])).toEqual([]);
  });

  it("breaks ties by list order", () => {
    expect(settle(b({ A: 10, B: 10, C: -10, D: -10 }))).toEqual([
      { from: "C", to: "A", amount: 10 },
      { from: "D", to: "B", amount: 10 },
    ]);
  });

  it("throws when balances don't add up to zero", () => {
    expect(() => settle(b({ A: 10, B: -5 }))).toThrow(RangeError);
  });
});
