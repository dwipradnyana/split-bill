import type { StoredBill } from "./model";

/** Where to send money: a bank account or e-wallet (payment-info design). */
export interface PaymentMethod {
  /** Typed freely: "BCA", "GoPay", … */
  provider: string;
  /** Account or phone number as typed; digits, spaces, "-" and "+". */
  number: string;
  /** Account holder name, if given. */
  holder?: string;
}

/** A settlement transfer the owner marked as paid. Amount in minor units. */
export interface PaidMark {
  from: string;
  to: string;
  amount: number;
}

export const MAX_METHODS = 3;
const MAX_PROVIDER = 30;
const MAX_NUMBER = 34;
const MAX_HOLDER = 100;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);

/** Checks one untrusted method; returns a clean copy or null. */
export function parseMethod(input: unknown): PaymentMethod | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return null;
  }
  const o = input as Record<string, unknown>;
  const provider = text(o.provider);
  const number = text(o.number);
  const holder = o.holder === undefined ? "" : text(o.holder);
  if (!provider || provider.length > MAX_PROVIDER) return null;
  if (!number || number.length > MAX_NUMBER) return null;
  if (!/^[0-9+\- ]+$/.test(number) || !/\d/.test(number)) return null;
  if (holder === null || holder.length > MAX_HOLDER) return null;
  return holder ? { provider, number, holder } : { provider, number };
}

/** Valid methods only, at most MAX_METHODS. */
export function cleanMethods(list: readonly unknown[]): PaymentMethod[] {
  return list
    .map(parseMethod)
    .filter((m): m is PaymentMethod => m !== null)
    .slice(0, MAX_METHODS);
}

/** Sets a person's payment details on this bill; an empty list removes them. */
export function setPersonPayTo(
  bill: StoredBill,
  personId: string,
  methods: readonly PaymentMethod[],
): StoredBill {
  const rest = { ...bill.payTo };
  delete rest[personId];
  const payTo =
    methods.length > 0 ? { ...rest, [personId]: [...methods] } : rest;
  const next: StoredBill = { ...bill, payTo };
  if (Object.keys(payTo).length === 0) delete next.payTo;
  return next;
}

/** What the editor shows per row: free text, possibly incomplete. */
export type MethodRow = { provider: string; number: string; holder: string };

/**
 * Turns editor rows into methods. Blank rows are skipped. While any row is
 * invalid, `methods` is null so callers keep what was saved before.
 */
export function methodsFromRows(rows: readonly MethodRow[]): {
  methods: PaymentMethod[] | null;
  invalid: boolean[];
} {
  const blank = (r: MethodRow) => !r.provider.trim() && !r.number.trim();
  const parsed = rows.map((r) => (blank(r) ? null : parseMethod(r)));
  const invalid = rows.map((r, i) => !blank(r) && parsed[i] === null);
  const methods = invalid.some(Boolean)
    ? null
    : parsed.filter((m): m is PaymentMethod => m !== null);
  return { methods, invalid };
}

/** Which field of an editor row needs fixing, or null when the row is fine or blank. */
export function rowProblem(
  row: MethodRow,
): "provider" | "number" | "holder" | null {
  if (!row.provider.trim() && !row.number.trim()) return null;
  if (parseMethod(row)) return null;
  const provider = row.provider.trim();
  if (!provider || provider.length > MAX_PROVIDER) return "provider";
  if (row.holder.trim().length > MAX_HOLDER) return "holder";
  return "number";
}
