import { minorDigits } from "./currencies";

/**
 * Money is always an integer count of the currency's smallest unit (FR-39):
 * IDR 50.000 is 50000, USD 12.50 is 1250.
 */
export type Minor = number;

/** Throws unless `value` is a safe, non-negative integer amount. */
export function assertMinor(value: number, what = "amount"): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `${what} must be a non-negative safe integer, got ${value}`,
    );
  }
}

/**
 * Parses what a person typed into minor units, or returns null if it isn't a
 * valid amount. Accepts both "1.234,56" and "1,234.56" styles:
 *
 * - For 0-digit currencies (IDR, JPY), every "." and "," is a thousands
 *   separator: "50.000" → 50000.
 * - Otherwise the last separator is the decimal point when it is followed by
 *   1 to `digits` digits ("12.5" → 1250 USD); any other separator groups
 *   thousands ("1,234" → 123400 USD).
 *
 * Spaces and apostrophes are ignored. Signs, symbols and letters are rejected.
 */
export function parseAmount(input: string, currency: string): Minor | null {
  const digits = minorDigits(currency);
  let s = input.trim().replace(/[\s  ']/g, "");
  s = s.replace(/[.,]$/, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;

  let intPart = s;
  let fracPart = "";
  if (digits > 0) {
    const sep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
    const after = s.slice(sep + 1);
    if (sep >= 0 && after.length <= digits) {
      intPart = s.slice(0, sep);
      fracPart = after;
    }
  }

  const groups = intPart.split(/[.,]/);
  if (groups.slice(1).some((g) => g.length !== 3)) return null;

  const value = BigInt(groups.join("") + fracPart.padEnd(digits, "0"));
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(value);
}

/**
 * The app is English only, and the view link is rendered on the server, so
 * every screen, the image and the link use one number format: "50,000".
 */
export const AMOUNT_LOCALE = "en-US";

/**
 * Formats minor units as a plain number with the currency's decimals, e.g.
 * formatAmount(34650, "IDR", "id-ID") → "34.650". No currency symbol: the UI
 * shows the code once per bill.
 */
export function formatAmount(
  minor: Minor,
  currency: string,
  locale: string = AMOUNT_LOCALE,
): string {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`amount must be a safe integer, got ${minor}`);
  }
  const digits = minorDigits(currency);
  const sign = minor < 0 ? "-" : "";
  const abs = String(Math.abs(minor)).padStart(digits + 1, "0");
  const decimal =
    digits === 0 ? abs : `${abs.slice(0, -digits)}.${abs.slice(-digits)}`;
  // Passing a string keeps the value exact (no float conversion).
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(`${sign}${decimal}` as unknown as number);
}
