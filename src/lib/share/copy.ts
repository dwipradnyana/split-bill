import { minorDigits } from "../money";

/** An account or phone number as bank apps want it: no spaces or dashes. */
export function copyText(number: string): string {
  return number.replace(/[\s-]/g, "");
}

/** An amount as plain digits for a bank app: IDR 40425 → "40425", USD 1250 → "12.50". */
export function amountText(amount: number, currency: string): string {
  const digits = minorDigits(currency);
  if (digits === 0) return String(amount);
  const s = String(amount).padStart(digits + 1, "0");
  return `${s.slice(0, -digits)}.${s.slice(-digits)}`;
}
