import { describe, expect, it } from "vitest";
import { parsePercentNumber, parseScanReply, toMinor } from "./draft";
import { WORKED_REPLY } from "./fixtures";

describe("toMinor (FR-39)", () => {
  it("converts major units to minor units", () => {
    expect(toMinor(50000, "IDR")).toBe(50000);
    expect(toMinor("50.000", "IDR")).toBe(50000);
    expect(toMinor("50000.0", "IDR")).toBe(50000);
    expect(toMinor(12.5, "USD")).toBe(1250);
    expect(toMinor("12.50", "USD")).toBe(1250);
    expect(toMinor(0.1 + 0.2, "USD")).toBe(30);
    expect(toMinor("Rp 50.000", "IDR")).toBe(50000);
    expect(toMinor("$12.50", "USD")).toBe(1250);
    expect(toMinor("-5.00", "USD")).toBeNull();
  });

  it("reads rupiah printed with empty cents (50,000.00)", () => {
    expect(toMinor("50,000.00", "IDR")).toBe(50000);
    expect(toMinor("50.000,00", "IDR")).toBe(50000);
    expect(toMinor("1.500.000,00", "IDR")).toBe(1500000);
    expect(toMinor("Rp 50.000,-", "IDR")).toBe(50000);
    expect(toMinor("-50.000", "IDR")).toBeNull();
  });

  it("rounds half up at the currency's digits", () => {
    expect(toMinor(1.2345, "KWD")).toBe(1235);
    expect(toMinor(999.5, "IDR")).toBe(1000);
  });

  it("rejects anything that isn't a non-negative amount", () => {
    expect(toMinor(-1, "USD")).toBeNull();
    expect(toMinor(Number.NaN, "USD")).toBeNull();
    expect(toMinor(Infinity, "USD")).toBeNull();
    expect(toMinor("abc", "USD")).toBeNull();
    expect(toMinor(null, "USD")).toBeNull();
    expect(toMinor(1e300, "USD")).toBeNull();
  });
});

describe("parsePercentNumber", () => {
  it("gives basis points for 0 < p ≤ 100", () => {
    expect(parsePercentNumber(10)).toBe(1000);
    expect(parsePercentNumber(5.5)).toBe(550);
    expect(parsePercentNumber("11")).toBe(1100);
    expect(parsePercentNumber(0)).toBeNull();
    expect(parsePercentNumber(101)).toBeNull();
    expect(parsePercentNumber("x")).toBeNull();
  });
});

describe("parseScanReply (FR-43)", () => {
  it("reads the worked example", () => {
    const d = parseScanReply(WORKED_REPLY, "USD")!;
    expect(d.place).toBe("Warung X");
    expect(d.date).toBe("2026-11-20");
    expect(d.currency).toBe("IDR");
    expect(d.currencyFromReceipt).toBe(true);
    expect(d.items).toHaveLength(4);
    expect(d.items[3]).toEqual({
      name: "Es Teh",
      quantity: 4,
      unitPrice: 5000,
      unsure: "quantity",
    });
    expect(d.service).toEqual({ amount: 7000, basisPoints: 500 });
    expect(d.tax).toEqual({ amount: 14700, basisPoints: 1000 });
    expect(d.discounts).toEqual([]);
    expect(d.total).toBe(161700);
  });

  it("falls back when fields are missing or odd", () => {
    const d = parseScanReply(
      {
        currency: "Rp",
        date: "20/11/2026",
        items: [
          { name: "A", quantity: 0, unitPrice: 1000 },
          { name: "B", quantity: 2.5, unitPrice: 1000 },
          { name: "C", unitPrice: 1000, unsure: "colour" },
          { name: "x".repeat(150), quantity: 1, unitPrice: 1000 },
          { name: "  ", quantity: 1, unitPrice: 1000 },
          { name: "Bad", quantity: 1, unitPrice: -5 },
        ],
        service: { amount: "nope" },
        total: "abc",
      },
      "IDR",
    )!;
    expect(d.currency).toBe("IDR");
    expect(d.currencyFromReceipt).toBe(false);
    expect(d.date).toBeNull();
    expect(d.place).toBe("");
    expect(d.items.map((i) => i.quantity)).toEqual([1, 1, 1, 1]);
    expect(d.items[2].unsure).toBeUndefined();
    expect(d.items[3].name).toHaveLength(100);
    expect(d.service).toBeNull();
    expect(d.total).toBeNull();
  });

  it("treats a printed total of 0 as no total, so there's no false mismatch", () => {
    const d = parseScanReply(
      { items: [{ name: "A", quantity: 1, unitPrice: "5.000" }], total: "0" },
      "IDR",
    )!;
    expect(d.total).toBeNull();
  });

  it("rejects impossible dates", () => {
    const d = parseScanReply({ ...WORKED_REPLY, date: "2026-02-30" }, "IDR")!;
    expect(d.date).toBeNull();
  });

  it("caps items at 300 and discounts at 20", () => {
    const d = parseScanReply(
      {
        items: Array.from({ length: 310 }, (_, i) => ({
          name: `I${i}`,
          quantity: 1,
          unitPrice: 1,
        })),
        discounts: Array.from({ length: 25 }, () => ({
          label: "Promo",
          amount: 10,
        })),
      },
      "IDR",
    )!;
    expect(d.items).toHaveLength(300);
    expect(d.discounts).toHaveLength(20);
    expect(d.discounts[0]).toEqual({ label: "Promo", amount: 10 });
  });

  it("returns null when there are no items", () => {
    expect(parseScanReply({ items: [] }, "IDR")).toBeNull();
    expect(parseScanReply("x", "IDR")).toBeNull();
    expect(parseScanReply(null, "IDR")).toBeNull();
    expect(parseScanReply({ items: "nope" }, "IDR")).toBeNull();
    expect(
      parseScanReply({ items: [{ name: "", unitPrice: 1 }] }, "IDR"),
    ).toBeNull();
  });
});
