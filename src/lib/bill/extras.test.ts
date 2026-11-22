import { describe, expect, it } from "vitest";
import {
  parseAdjustment,
  parsePercent,
  paySingle,
  removeCharge,
  removeDiscount,
  setPayerAmount,
  setReceiptTotal,
  startSplitPayment,
  upsertCharge,
  upsertDiscount,
} from "./extras";
import { createBill, type StoredBill } from "./model";

const base = (): StoredBill => ({
  ...createBill({ id: "b", now: 1, date: "2026-11-22", currency: "IDR" }),
  people: [
    { id: "a", name: "Ayu" },
    { id: "b", name: "Budi" },
  ],
});

describe("parsePercent", () => {
  it("parses to basis points", () => {
    expect(parsePercent("10")).toBe(1000);
    expect(parsePercent("5.5%")).toBe(550);
    expect(parsePercent("7,25")).toBe(725);
    expect(parsePercent("100")).toBe(10000);
  });
  it("rejects bad input", () => {
    for (const s of ["", "0", "abc", "-5", "100.01", "1.234", "101"]) {
      expect(parsePercent(s)).toBeNull();
    }
  });
});

describe("parseAdjustment", () => {
  it("parses fixed amounts in the bill currency", () => {
    expect(parseAdjustment({ mode: "fixed", value: "10.000" }, "IDR")).toEqual({
      kind: "fixed",
      amount: 10000,
    });
    expect(parseAdjustment({ mode: "fixed", value: "0" }, "IDR")).toBeNull();
    expect(parseAdjustment({ mode: "percent", value: "10" }, "IDR")).toEqual({
      kind: "percent",
      basisPoints: 1000,
    });
  });
});

describe("charges and discounts", () => {
  it("adds, updates and removes", () => {
    let b = upsertCharge(base(), {
      id: "c1",
      type: "tax",
      label: "  PB1 ",
      value: { kind: "percent", basisPoints: 1000 },
    });
    expect(b.charges[0].label).toBe("PB1");
    b = upsertCharge(b, {
      id: "c1",
      type: "tax",
      label: "",
      value: { kind: "percent", basisPoints: 1100 },
    });
    expect(b.charges).toHaveLength(1);
    expect(b.charges[0].label).toBeUndefined();
    expect(removeCharge(b, "c1").charges).toEqual([]);
  });
  it("keeps 'equal' split only for fixed discounts", () => {
    let b = upsertDiscount(base(), {
      id: "d1",
      value: { kind: "fixed", amount: 5000 },
      split: "equal",
    });
    expect(b.discounts[0].split).toBe("equal");
    b = upsertDiscount(b, {
      id: "d1",
      value: { kind: "percent", basisPoints: 500 },
      split: "equal",
    });
    expect(b.discounts[0].split).toBeUndefined();
    expect(removeDiscount(b, "d1").discounts).toEqual([]);
  });
});

describe("receipt total", () => {
  it("sets, clears and rejects", () => {
    expect(setReceiptTotal(base(), "150.000")?.receiptTotal).toBe(150000);
    expect(setReceiptTotal(base(), "  ")?.receiptTotal).toBeNull();
    expect(setReceiptTotal(base(), "abc")).toBeNull();
  });
});

describe("payers", () => {
  it("switches from single to split and edits amounts", () => {
    let b = paySingle(base(), "b");
    b = startSplitPayment(b, 100000);
    expect(b.payment).toEqual({
      kind: "split",
      payers: [{ personId: "b", amount: 100000 }],
    });
    b = setPayerAmount(b, "a", 40000);
    b = setPayerAmount(b, "b", 60000);
    expect(b.payment).toEqual({
      kind: "split",
      payers: [
        { personId: "a", amount: 40000 },
        { personId: "b", amount: 60000 },
      ],
    });
    b = setPayerAmount(b, "a", 0);
    expect(b.payment).toMatchObject({
      payers: [{ personId: "b", amount: 60000 }],
    });
  });
  it("defaults to the first person when none chosen", () => {
    const b = startSplitPayment(base(), 5);
    expect(b.payment).toMatchObject({ payers: [{ personId: "a", amount: 5 }] });
  });
  it("ignores amount edits in single mode", () => {
    const b = base();
    expect(setPayerAmount(b, "a", 5)).toBe(b);
  });
});
