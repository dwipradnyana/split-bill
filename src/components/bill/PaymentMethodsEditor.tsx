"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";
import {
  MAX_METHODS,
  methodsFromRows,
  rowProblem,
  type MethodRow as Row,
  type PaymentMethod,
} from "@/lib/bill/payment";

type Problem = ReturnType<typeof rowProblem>;

const problemText: Record<NonNullable<Problem>, string> = {
  provider: en.pay.invalidProvider,
  number: en.pay.invalid,
  holder: en.pay.invalidHolder,
};

const toRow = (m: PaymentMethod): Row => ({
  provider: m.provider,
  number: m.number,
  holder: m.holder ?? "",
});

/**
 * Up to three bank accounts or e-wallets for one person (payment-info
 * design). Reports on every change, but only while every row is valid, so a
 * half-typed or mistyped row never deletes what was saved. Errors show on blur.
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
  const [bad, setBad] = useState<Problem[]>([]);
  const id = useId();

  /** Saves the rows if they are all valid; `showErrors` on blur and removal. */
  function report(next: Row[], showErrors: boolean) {
    const { methods } = methodsFromRows(next);
    const problems = next.map(rowProblem);
    if (showErrors) setBad(problems);
    // While typing, only clear errors; new ones wait for blur.
    else setBad((b) => b.map((was, i) => (was && problems[i]) || null));
    if (methods) onChange(methods);
  }

  function set(i: number, field: keyof Row, v: string) {
    const next = rows.map((r, j) => (j === i ? { ...r, [field]: v } : r));
    setRows(next);
    report(next, false);
  }

  const field =
    "border-line bg-field h-11 w-full min-w-0 rounded-full border-2 px-4 text-[15px] font-bold outline-none focus:border-current";

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <span id={id} className="text-card-sub px-2 text-[13px] font-extrabold">
        {label}
      </span>
      {rows.map((r, i) => {
        // Several rows get numbered names, so each control is unique.
        const n = (name: string) =>
          rows.length > 1 ? `${name} ${i + 1}` : name;
        return (
          <div
            key={i}
            className="border-line flex flex-col gap-1.5 rounded-[20px] border-2 border-dashed p-2"
          >
            <div className="grid grid-cols-[2fr_3fr] gap-1.5">
              <input
                aria-label={n(en.pay.provider)}
                aria-invalid={bad[i] === "provider" || undefined}
                placeholder={en.pay.providerHint}
                value={r.provider}
                maxLength={30}
                autoComplete="off"
                onChange={(e) => set(i, "provider", e.target.value)}
                onBlur={() => report(rows, true)}
                className={field}
              />
              <input
                aria-label={n(en.pay.number)}
                placeholder={en.pay.number}
                value={r.number}
                maxLength={34}
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={bad[i] === "number" || undefined}
                onChange={(e) => set(i, "number", e.target.value)}
                onBlur={() => report(rows, true)}
                className={field}
              />
            </div>
            <div className="flex gap-1.5">
              <input
                aria-label={n(en.pay.holder)}
                aria-invalid={bad[i] === "holder" || undefined}
                placeholder={en.pay.holder}
                value={r.holder}
                maxLength={100}
                autoComplete="off"
                onChange={(e) => set(i, "holder", e.target.value)}
                onBlur={() => report(rows, true)}
                className={field}
              />
              <button
                type="button"
                aria-label={n(en.pay.remove)}
                onClick={() => {
                  const next = rows.filter((_, j) => j !== i);
                  setRows(next);
                  report(next, true);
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
                {problemText[bad[i]]}
              </p>
            )}
          </div>
        );
      })}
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
