import { en } from "@/i18n/en";
import type { AdjustmentValue, Charge, Discount } from "@/lib/calc";
import { formatAmount } from "@/lib/money";

function percentText(basisPoints: number): string {
  return `${Number((basisPoints / 100).toFixed(2))}%`;
}

export const chargeName = (c: Charge) =>
  c.label || (c.type === "tax" ? en.extras.tax : en.extras.service);

export const discountName = (d: Discount) => d.label || en.extras.discount;

/** "10%", or "Fixed amount" when the amount is already shown beside it. */
export const valueText = (v: AdjustmentValue) =>
  v.kind === "percent" ? percentText(v.basisPoints) : en.extras.fixed;

/** "Service 5% · Tax 10%", or "None". */
export function summaryText(
  list: readonly { name: string; value: AdjustmentValue }[],
): string {
  if (list.length === 0) return en.extras.none;
  return list
    .map(({ name, value }) =>
      value.kind === "percent"
        ? `${name} ${percentText(value.basisPoints)}`
        : name,
    )
    .join(" · ");
}

/** Plain number for an input, e.g. 5000 IDR → "5000", 1250 USD → "12.50". */
export function inputText(minor: number, currency: string): string {
  return formatAmount(minor, currency, "en-US").replace(/,/g, "");
}
