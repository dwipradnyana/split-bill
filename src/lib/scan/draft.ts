import { normalizeName } from "../bill/names";
import { isCurrencyCode, minorDigits, parseAmount, type Minor } from "../money";

/**
 * What a receipt scan produced, checked and in minor units (FR-43, NFR-9a).
 * The owner reviews it before anything reaches a bill (FR-45).
 */

/** Which field of an item the model wasn't sure about (FR-45). */
export type Unsure = "name" | "quantity" | "price";

export interface DraftItem {
  name: string;
  quantity: number;
  unitPrice: Minor;
  unsure?: Unsure;
}

/** Service or tax: the printed amount, plus the % when one was printed. */
export interface DraftExtra {
  amount: Minor;
  basisPoints?: number;
}

export interface DraftDiscount {
  label?: string;
  amount: Minor;
}

export interface ScanDraft {
  /** Restaurant or shop name; becomes the bill title. May be "". */
  place: string;
  /** YYYY-MM-DD, or null when none was printed (or it wasn't a real date). */
  date: string | null;
  currency: string;
  /** False when the receipt showed no usable currency and the fallback was used. */
  currencyFromReceipt: boolean;
  items: DraftItem[];
  service: DraftExtra | null;
  tax: DraftExtra | null;
  discounts: DraftDiscount[];
  /** Total printed on the receipt. */
  total: Minor | null;
}

export const SCAN_LIMITS = { items: 300, discounts: 20, text: 100 } as const;

const UNSURE: readonly Unsure[] = ["name", "quantity", "price"];

/** "12.345" rounded half up to `digits` decimals, as an integer of minor units. */
function decimalToMinor(s: string, digits: number): Minor | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const frac = (m[2] ?? "").padEnd(digits + 1, "0");
  let value = BigInt(m[1] + frac.slice(0, digits));
  if (Number(frac[digits]) >= 5) value += BigInt(1);
  return value > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(value);
}

/**
 * A model amount in major units (a number, or a numeric string such as
 * "50.000" or "12.50") as minor units, or null if it isn't a usable amount.
 */
export function toMinor(value: unknown, currency: string): Minor | null {
  const digits = minorDigits(currency);
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    // toFixed keeps the decimal exact enough for rounding; it switches to
    // exponent form above 1e21, which decimalToMinor then rejects.
    return decimalToMinor(value.toFixed(digits + 2), digits);
  }
  if (typeof value !== "string") return null;
  // "50.000,-" is how rupiah prices often say "no cents".
  const v = value.trim().replace(/[.,]-$/, "");
  if (v.includes("-")) return null;
  // Drop currency symbols and codes ("Rp 50.000", "$12.50").
  const s = v.replace(/[^\d.,\s']/g, "").trim();
  const parsed = parseAmount(s, currency) ?? decimalToMinor(s, digits);
  if (parsed !== null || digits > 0) return parsed;
  // A currency without cents printed with empty ones: "50,000.00".
  const whole = s.replace(/[.,]0{1,2}$/, "");
  return whole === s ? null : parseAmount(whole, currency);
}

/** A printed percentage (10, "5.5") as basis points, for 0 < p ≤ 100. */
export function parsePercentNumber(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const bp = Math.round(n * 100);
  return bp > 0 && bp <= 10000 ? bp : null;
}

const obj = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

function text(v: unknown): string {
  return typeof v === "string"
    ? normalizeName(v).slice(0, SCAN_LIMITS.text).trim()
    : "";
}

function isoDate(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const [y, m, d] = v.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? v : null;
}

function quantity(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 999
    ? n
    : 1;
}

function item(v: unknown, currency: string): DraftItem | null {
  const o = obj(v);
  if (!o) return null;
  const name = text(o.name);
  const unitPrice = toMinor(o.unitPrice, currency);
  if (!name || unitPrice === null) return null;
  const result: DraftItem = { name, quantity: quantity(o.quantity), unitPrice };
  if (UNSURE.includes(o.unsure as Unsure)) result.unsure = o.unsure as Unsure;
  return result;
}

function extra(v: unknown, currency: string): DraftExtra | null {
  const o = obj(v);
  const amount = o ? toMinor(o.amount, currency) : null;
  if (!o || amount === null || amount === 0) return null;
  const basisPoints = parsePercentNumber(o.percent);
  return basisPoints === null ? { amount } : { amount, basisPoints };
}

function discount(v: unknown, currency: string): DraftDiscount | null {
  const o = obj(v);
  const amount = o ? toMinor(o.amount, currency) : null;
  if (!o || amount === null || amount === 0) return null;
  const label = text(o.label);
  return label ? { label, amount } : { amount };
}

/**
 * Checks the model's JSON reply and turns it into a draft (FR-43).
 * Returns null when no usable item was found.
 */
export function parseScanReply(
  raw: unknown,
  fallbackCurrency: string,
): ScanDraft | null {
  const o = obj(raw);
  if (!o || !Array.isArray(o.items)) return null;

  const code = typeof o.currency === "string" ? o.currency.trim() : "";
  const fromReceipt = isCurrencyCode(code.toUpperCase());
  const currency = fromReceipt ? code.toUpperCase() : fallbackCurrency;

  const items = o.items
    .map((i) => item(i, currency))
    .filter((i): i is DraftItem => i !== null)
    .slice(0, SCAN_LIMITS.items);
  if (items.length === 0) return null;

  const discounts = (Array.isArray(o.discounts) ? o.discounts : [])
    .map((d) => discount(d, currency))
    .filter((d): d is DraftDiscount => d !== null)
    .slice(0, SCAN_LIMITS.discounts);

  return {
    place: text(o.place),
    date: isoDate(o.date),
    currency,
    currencyFromReceipt: fromReceipt,
    items,
    service: extra(o.service, currency),
    tax: extra(o.tax, currency),
    discounts,
    // A total of 0 is a misread, not a free meal: leave the check out.
    total: toMinor(o.total, currency) || null,
  };
}
