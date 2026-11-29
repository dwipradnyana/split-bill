import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import type { StoredBill } from "@/lib/bill";

/**
 * The Setup notice after a scan (FR-47), naming only what the receipt
 * actually filled in. Null for a bill that was typed in.
 */
export function receiptNotice(bill: StoredBill): string | null {
  if (!bill.fromReceipt) return null;
  const t = en.setup.fromReceipt;
  const n = bill.fromReceipt.items;
  const discounts = bill.discounts.length;
  const parts = [
    bill.title.trim() && t.title,
    n === 1 ? t.itemOne : fill(t.itemOther, { n }),
    bill.charges.some((c) => c.type === "service") && t.service,
    bill.charges.some((c) => c.type === "tax") && t.tax,
    discounts === 1
      ? t.discountOne
      : discounts > 1 && fill(t.discountOther, { n: discounts }),
  ].filter((p): p is string => typeof p === "string" && p !== "");
  const list = new Intl.ListFormat("en-GB", { type: "conjunction" }).format(
    parts,
  );
  return fill(t.line, { list });
}
