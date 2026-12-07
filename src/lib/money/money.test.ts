import { describe, expect, it, vi } from "vitest";
import {
  CURRENCY_CODES,
  assertMinor,
  formatAmount,
  isCurrencyCode,
  minorDigits,
  parseAmount,
} from ".";

describe("currencies", () => {
  it("knows the digits for common currencies (FR-2)", () => {
    expect(minorDigits("IDR")).toBe(0);
    expect(minorDigits("JPY")).toBe(0);
    expect(minorDigits("USD")).toBe(2);
    expect(minorDigits("EUR")).toBe(2);
    expect(minorDigits("KWD")).toBe(3);
  });

  it("rejects unknown codes", () => {
    expect(isCurrencyCode("IDR")).toBe(true);
    expect(isCurrencyCode("XXX")).toBe(false);
    expect(isCurrencyCode("idr")).toBe(false);
    expect(() => minorDigits("XXX")).toThrow(RangeError);
  });

  it("has unique, well-formed codes", () => {
    expect(new Set(CURRENCY_CODES).size).toBe(CURRENCY_CODES.length);
    for (const code of CURRENCY_CODES) expect(code).toMatch(/^[A-Z]{3}$/);
  });
});

describe("assertMinor", () => {
  it("accepts non-negative safe integers", () => {
    expect(() => assertMinor(0)).not.toThrow();
    expect(() => assertMinor(Number.MAX_SAFE_INTEGER)).not.toThrow();
  });

  it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects %s",
    (v) => {
      expect(() => assertMinor(v)).toThrow(RangeError);
    },
  );
});

describe("parseAmount", () => {
  it.each([
    ["50000", "IDR", 50000],
    ["50.000", "IDR", 50000],
    ["50,000", "IDR", 50000],
    ["1.250.000", "IDR", 1250000],
    [" 50 000 ", "IDR", 50000],
    ["12", "USD", 1200],
    ["12.5", "USD", 1250],
    ["12,50", "USD", 1250],
    ["1,234.56", "USD", 123456],
    ["1.234,56", "USD", 123456],
    ["1,234", "USD", 123400],
    ["1'234.5", "CHF", 123450],
    ["12.", "USD", 1200],
    ["0", "USD", 0],
    ["1.234", "KWD", 1234],
    ["1,234.567", "KWD", 1234567],
    ["1000", "JPY", 1000],
  ])("%s %s → %s", (input, currency, expected) => {
    expect(parseAmount(input, currency)).toBe(expected);
  });

  it.each([
    ["", "USD"],
    ["abc", "USD"],
    ["-5", "USD"],
    ["$5", "USD"],
    [".5", "USD"],
    ["1.2345", "USD"],
    ["12.34.5", "IDR"],
    ["1,23,456", "IDR"],
    ["99999999999999999999", "IDR"],
  ])("rejects %j for %s", (input, currency) => {
    expect(parseAmount(input, currency)).toBeNull();
  });

  it("throws on an unknown currency", () => {
    expect(() => parseAmount("1", "XXX")).toThrow(RangeError);
  });
});

describe("formatAmount", () => {
  it("uses the currency's decimals and the locale's separators", () => {
    expect(formatAmount(34650, "IDR", "id-ID")).toBe("34.650");
    expect(formatAmount(161700, "IDR", "en-US")).toBe("161,700");
    expect(formatAmount(1250, "USD", "en-US")).toBe("12.50");
    expect(formatAmount(5, "USD", "en-US")).toBe("0.05");
    expect(formatAmount(1234567, "KWD", "en-US")).toBe("1,234.567");
    expect(formatAmount(0, "JPY", "en-US")).toBe("0");
  });

  it("uses en-US when no locale is given, whatever the device's language", () => {
    const Real = Intl.NumberFormat;
    const spy = vi.spyOn(Intl, "NumberFormat").mockImplementation(function (
      locale?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions,
    ) {
      return new Real(locale ?? "id-ID", options);
    } as unknown as typeof Intl.NumberFormat);
    try {
      expect(formatAmount(50000, "IDR")).toBe("50,000");
    } finally {
      spy.mockRestore();
    }
  });

  it("formats negatives and huge values exactly", () => {
    expect(formatAmount(-1250, "USD", "en-US")).toBe("-12.50");
    expect(formatAmount(Number.MAX_SAFE_INTEGER, "USD", "en-US")).toBe(
      "90,071,992,547,409.91",
    );
  });

  it("round-trips with parseAmount", () => {
    for (const [minor, cur] of [
      [123456, "USD"],
      [50000, "IDR"],
      [1234567, "KWD"],
    ] as const) {
      expect(parseAmount(formatAmount(minor, cur, "en-US"), cur)).toBe(minor);
      expect(parseAmount(formatAmount(minor, cur, "de-DE"), cur)).toBe(minor);
    }
  });

  it("rejects non-integers", () => {
    expect(() => formatAmount(1.5, "USD")).toThrow(RangeError);
  });
});
