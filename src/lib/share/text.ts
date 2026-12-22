import { displayTitle, formatBillDate, type StoredBill } from "../bill";
import type { BillResult } from "../calc";
import { formatAmount } from "../money";

/**
 * WhatsApp-formatted summary (FR-34): *bold* names and totals, one line per
 * person, then who pays whom. No payment details (FR-23). `link` is added
 * when the bill has a view link (Phase 4).
 */
export function buildShareText(
  bill: StoredBill,
  result: BillResult,
  options: { link?: string; locale?: string } = {},
): string {
  const money = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency, options.locale)}`;
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";

  const lines = [`*${displayTitle(bill)}*`, formatBillDate(bill.date), ""];
  for (const p of result.people) {
    lines.push(`*${name(p.personId)}*: ${money(p.total)}`);
  }
  lines.push("", `Total: *${money(result.total)}*`);

  if (result.settlement.length > 0) {
    lines.push("", "*Who pays whom*");
    for (const t of result.settlement) {
      lines.push(`${name(t.from)} → ${name(t.to)}: ${money(t.amount)}`);
    }
  }
  if (options.link) lines.push("", options.link);
  return lines.join("\n");
}

/** Short message that goes with the shared image (FR-32). */
export function buildShareMessage(bill: StoredBill, link?: string): string {
  const base = `Bill: ${displayTitle(bill)}.`;
  return link ? `${base} Details: ${link}` : base;
}

/** `wa.me` last-resort share: opens WhatsApp with the text ready (FR-33). */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** A safe file name for the saved image, e.g. "Dinner-at-Warung-X.png". */
export function imageFileName(bill: StoredBill): string {
  const base = displayTitle(bill)
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return `${base || "bill"}.png`;
}
