"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";
import {
  MAX_METHODS,
  parseMethod,
  type PaymentMethod,
} from "@/lib/bill/payment";

type Row = { provider: string; number: string; holder: string };

const toRow = (m: PaymentMethod): Row => ({
  provider: m.provider,
  number: m.number,
  holder: m.holder ?? "",
});
const isBlank = (r: Row) => !r.provider.trim() && !r.number.trim();

/**
 * Up to three bank accounts or e-wallets for one person (payment-info
 * design). Reports the valid, non-blank rows on every blur and removal.
 */
export function PaymentMethodsEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: readonly PaymentMethod[];
  onChange: (methods: PaymentMethod[]) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => value.map(toRow));
  const [bad, setBad] = useState<boolean[]>([]);
  const id = useId();

  function report(next: Row[]) {
    const parsed = next.map((r) => (isBlank(r) ? null : parseMethod(r)));
    setBad(next.map((r, i) => !isBlank(r) && parsed[i] === null));
    onChange(parsed.filter((m): m is PaymentMethod => m !== null));
  }

  const set = (i: number, field: keyof Row, v: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [field]: v } : r)));

  const field =
    "border-line bg-field h-11 w-full min-w-0 rounded-full border-2 px-4 text-[15px] font-bold outline-none focus:border-current";

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <span id={id} className="text-card-sub px-2 text-[13px] font-extrabold">
        {label}
      </span>
      {rows.map((r, i) => (
        <div
          key={i}
          className="border-line flex flex-col gap-1.5 rounded-[20px] border-2 border-dashed p-2"
        >
          <div className="grid grid-cols-[2fr_3fr] gap-1.5">
            <input
              aria-label={en.pay.provider}
              placeholder={en.pay.providerHint}
              value={r.provider}
              maxLength={30}
              autoComplete="off"
              onChange={(e) => set(i, "provider", e.target.value)}
              onBlur={() => report(rows)}
              className={field}
            />
            <input
              aria-label={en.pay.number}
              placeholder={en.pay.number}
              value={r.number}
              maxLength={34}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={bad[i] || undefined}
              onChange={(e) => set(i, "number", e.target.value)}
              onBlur={() => report(rows)}
              className={field}
            />
          </div>
          <div className="flex gap-1.5">
            <input
              aria-label={en.pay.holder}
              placeholder={en.pay.holder}
              value={r.holder}
              maxLength={100}
              autoComplete="off"
              onChange={(e) => set(i, "holder", e.target.value)}
              onBlur={() => report(rows)}
              className={field}
            />
            <button
              type="button"
              aria-label={en.pay.remove}
              onClick={() => {
                const next = rows.filter((_, j) => j !== i);
                setRows(next);
                report(next);
              }}
              className="text-card-sub flex size-11 shrink-0 items-center justify-center rounded-full"
            >
              <Icon name="close" size={18} strokeWidth={2.6} />
            </button>
          </div>
          {bad[i] && (
            <p
              role="alert"
              className="text-bad-fg px-2 text-[13px] font-extrabold"
            >
              {en.pay.invalid}
            </p>
          )}
        </div>
      ))}
      {rows.length < MAX_METHODS && (
        <button
          type="button"
          onClick={() =>
            setRows((rs) => [...rs, { provider: "", number: "", holder: "" }])
          }
          className="border-card-sub text-card-fg flex h-11 items-center justify-center gap-1.5 self-start rounded-full border-2 border-dashed px-4 text-sm font-extrabold"
        >
          <Icon name="plus" size={16} strokeWidth={2.6} />
          {rows.length === 0 ? en.pay.addFirst : en.pay.add}
        </button>
      )}
    </div>
  );
}
