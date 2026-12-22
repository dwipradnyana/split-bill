"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import {
  addButton,
  detailText,
  errorText,
  field,
  fieldIcon,
  labelText,
  sheetDanger,
  sheetMain,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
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

const blank: Row = { provider: "", number: "", holder: "" };

/** "BCA 1234567890", or what can be added, for the row that opens the sheet. */
export function payToText(
  methods: readonly PaymentMethod[] | undefined,
): string {
  if (!methods || methods.length === 0) return en.pay.none;
  return methods.map((m) => `${m.provider} ${m.number}`).join(" · ");
}

/**
 * Up to three bank accounts or e-wallets for one person (FR-52). Nothing
 * changes until Save, and Save waits until every row is valid, so a mistyped
 * number never replaces the saved one.
 */
export function PaySheet({
  name,
  value,
  onClose,
  onSave,
}: {
  name: string;
  value: readonly PaymentMethod[];
  onClose: () => void;
  onSave: (methods: PaymentMethod[]) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    value.length > 0 ? value.map(toRow) : [blank],
  );
  const [bad, setBad] = useState<Problem[]>([]);
  const id = useId();

  const check = (next: Row[]) => setBad(next.map(rowProblem));

  function set(i: number, key: keyof Row, v: string) {
    const next = rows.map((r, j) => (j === i ? { ...r, [key]: v } : r));
    setRows(next);
    // While typing, only clear errors; new ones wait for blur or Save.
    setBad((b) => b.map((was, j) => (was && rowProblem(next[j])) || null));
  }

  function save() {
    const { methods } = methodsFromRows(rows);
    if (methods) return onSave(methods);
    check(rows);
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={fill(en.pay.details, { name })}
      keepTyped
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-4"
      >
        {rows.map((r, i) => {
          const many = rows.length > 1;
          // Several accounts get numbered names, so each field is unique.
          const n = (text: string) => (many ? `${text} ${i + 1}` : text);
          const input = (
            key: keyof Row,
            label: string,
            props: React.ComponentProps<"input">,
          ) => {
            const inputId = `${id}-${i}-${key}`;
            return (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={inputId} className={labelText}>
                  {n(label)}
                </label>
                <input
                  id={inputId}
                  value={r[key]}
                  autoComplete="off"
                  aria-invalid={bad[i] === key || undefined}
                  aria-describedby={bad[i] ? `${id}-${i}-error` : undefined}
                  onChange={(e) => set(i, key, e.target.value)}
                  onBlur={() => check(rows)}
                  className={field}
                  {...props}
                />
              </div>
            );
          };
          return (
            <div
              key={i}
              role="group"
              aria-label={many ? fill(en.pay.account, { n: i + 1 }) : name}
              className={`flex flex-col gap-3 ${i > 0 ? "border-line border-t pt-4" : ""}`}
            >
              {many && (
                <div className="flex items-center justify-between">
                  <span className="text-body font-bold" aria-hidden="true">
                    {fill(en.pay.account, { n: i + 1 })}
                  </span>
                  <button
                    type="button"
                    aria-label={fill(en.pay.removeNumbered, { n: i + 1 })}
                    onClick={() => {
                      const next = rows.filter((_, j) => j !== i);
                      setRows(next);
                      check(next);
                    }}
                    className={fieldIcon}
                  >
                    <Icon name="close" size={18} strokeWidth={2.6} />
                  </button>
                </div>
              )}
              {input("provider", en.pay.provider, {
                placeholder: en.pay.providerHint,
                maxLength: 30,
              })}
              {input("number", en.pay.number, {
                maxLength: 34,
                inputMode: "numeric",
              })}
              {input("holder", en.pay.holder, { maxLength: 100 })}
              {bad[i] && (
                <p id={`${id}-${i}-error`} role="alert" className={errorText}>
                  {problemText[bad[i]]}
                </p>
              )}
            </div>
          );
        })}
        {rows.length < MAX_METHODS && (
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, blank])}
            className={addButton}
          >
            <Icon name="plus" size={16} strokeWidth={2.6} />
            {en.pay.add}
          </button>
        )}
        <p className={detailText}>{en.pay.note}</p>
        <div className="flex gap-2">
          {rows.length === 1 && value.length > 0 && (
            <button
              type="button"
              onClick={() => onSave([])}
              className={sheetDanger}
            >
              {en.pay.remove}
            </button>
          )}
          <button type="submit" className={sheetMain}>
            {en.common.save}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
