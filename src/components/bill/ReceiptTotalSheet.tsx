"use client";

import { useId, useState } from "react";
import { Note } from "@/components/ui/Parts";
import { Sheet } from "@/components/ui/Sheet";
import { errorText, field, labelText, sheetMain } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { setReceiptTotal, type StoredBill } from "@/lib/bill";
import { formatAmount } from "@/lib/money";
import { inputText } from "./extrasText";

/** Optional printed total, compared with the app's total (FR-16). */
export function ReceiptTotalSheet({
  bill,
  total,
  onClose,
  onSave,
}: {
  bill: StoredBill;
  total: number;
  onClose: () => void;
  onSave: (receiptTotal: number | null) => void;
}) {
  const { currency } = bill;
  const [text, setText] = useState(
    bill.receiptTotal == null ? "" : inputText(bill.receiptTotal, currency),
  );
  const [error, setError] = useState(false);
  const ids = { value: useId(), error: useId() };
  const typed = setReceiptTotal(bill, text);
  const diff = typed?.receiptTotal == null ? null : typed.receiptTotal - total;

  return (
    <Sheet open onClose={onClose} title={en.extras.receiptTitle} keepTyped>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (typed) onSave(typed.receiptTotal ?? null);
          else setError(true);
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-body font-medium">{en.extras.receiptHint}</p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.value} className={labelText}>
            {fill(en.extras.receiptLabel, { currency })}
          </label>
          <input
            id={ids.value}
            value={text}
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            aria-invalid={error || undefined}
            aria-describedby={error ? ids.error : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setError(false);
            }}
            className={field}
          />
          <p id={ids.error} role="alert" className={errorText}>
            {error && en.extras.receiptInvalid}
          </p>
        </div>
        {diff === 0 && <Note kind="ok">✓ {en.extras.receiptMatch}</Note>}
        {diff !== null && diff !== 0 && (
          <Note>
            {fill(
              diff > 0
                ? en.extras.receiptMismatchMore
                : en.extras.receiptMismatchLess,
              { diff: formatAmount(Math.abs(diff), currency) },
            )}
          </Note>
        )}
        <div className="flex">
          <button type="submit" className={sheetMain}>
            {en.common.save}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
