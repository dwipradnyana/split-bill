"use client";

import { useId, useState } from "react";
import { Segments } from "@/components/ui/Parts";
import { Sheet } from "@/components/ui/Sheet";
import {
  detailText,
  errorText,
  field,
  labelText,
  sheetDanger,
  sheetMain,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { parseAdjustment } from "@/lib/bill";
import type { AdjustmentValue, Charge, Discount } from "@/lib/calc";
import { newId } from "@/lib/id";
import { inputText } from "./extrasText";

type Mode = "percent" | "fixed";

/** Fields both sheets share: a name, percent or fixed, and the value. */
function useAdjustment(
  start: { label?: string; value: AdjustmentValue } | undefined,
  currency: string,
  startMode: Mode,
) {
  const [label, setLabel] = useState(start?.label ?? "");
  const [mode, setMode] = useState<Mode>(start?.value.kind ?? startMode);
  const [text, setText] = useState(() => {
    if (!start) return "";
    return start.value.kind === "percent"
      ? String(start.value.basisPoints / 100)
      : inputText(start.value.amount, currency);
  });
  const [error, setError] = useState(false);
  return {
    label,
    setLabel,
    mode,
    setMode: (m: Mode) => {
      setMode(m);
      setError(false);
    },
    text,
    setText: (t: string) => {
      setText(t);
      setError(false);
    },
    error,
    fail: () => setError(true),
    value: parseAdjustment({ mode, value: text }, currency),
  };
}

function Fields({
  form,
  currency,
  labelHint,
  effect,
}: {
  form: ReturnType<typeof useAdjustment>;
  currency: string;
  labelHint: string;
  /** What saving this does to the bill, once the value makes sense. */
  effect: string | null;
}) {
  const ids = { label: useId(), value: useId(), error: useId() };
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={ids.label} className={labelText}>
          {en.extras.label}
        </label>
        <input
          id={ids.label}
          value={form.label}
          placeholder={labelHint}
          autoComplete="off"
          onChange={(e) => form.setLabel(e.target.value)}
          className={field}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={labelText} aria-hidden="true">
          {en.extras.howMuch}
        </span>
        <Segments
          label={en.extras.howMuch}
          options={[
            { value: "percent", label: en.extras.percent },
            { value: "fixed", label: en.extras.fixed },
          ]}
          value={form.mode}
          onChange={form.setMode}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={ids.value} className={labelText}>
          {form.mode === "percent"
            ? en.extras.valuePercent
            : fill(en.extras.valueFixed, { currency })}
        </label>
        <input
          id={ids.value}
          value={form.text}
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          aria-invalid={form.error || undefined}
          aria-describedby={form.error ? ids.error : undefined}
          onChange={(e) => form.setText(e.target.value)}
          className={field}
        />
        <p id={ids.error} role="alert" className={errorText}>
          {form.error && en.extras.errValue}
        </p>
      </div>
      {effect && <p className={detailText}>{effect}</p>}
    </>
  );
}

function Actions({ onDelete }: { onDelete?: () => void }) {
  return (
    <div className="flex gap-2">
      {onDelete && (
        <button type="button" onClick={onDelete} className={sheetDanger}>
          {en.common.delete}
        </button>
      )}
      <button type="submit" className={sheetMain}>
        {en.common.save}
      </button>
    </div>
  );
}

interface SheetProps<T> {
  currency: string;
  start?: T;
  /** The amount this would add or take off, formatted. */
  preview: (value: T) => string;
  onClose: () => void;
  onSave: (value: T) => void;
  onDelete: (id: string) => void;
}

/** Add or edit tax or service (FR-13). */
export function ChargeSheet({
  currency,
  start,
  startType,
  preview,
  onClose,
  onSave,
  onDelete,
}: SheetProps<Charge> & { startType: Charge["type"] }) {
  const [id] = useState(() => start?.id ?? newId());
  const [type, setType] = useState<Charge["type"]>(start?.type ?? startType);
  const form = useAdjustment(start, currency, "percent");
  const { label, value } = form;
  const next = value && { id, type, label, value };
  return (
    <Sheet
      open
      onClose={onClose}
      title={start ? en.extras.editCharge : en.extras.addCharge}
      keepTyped
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (next) onSave(next);
          else form.fail();
        }}
        className="flex flex-col gap-4"
      >
        <Segments
          label={en.extras.type}
          options={[
            { value: "service", label: en.extras.service },
            { value: "tax", label: en.extras.tax },
          ]}
          value={type}
          onChange={setType}
        />
        <Fields
          form={form}
          currency={currency}
          labelHint={en.extras.labelHintCharge}
          effect={next && fill(en.extras.addsUp, { amount: preview(next) })}
        />
        <Actions onDelete={start ? () => onDelete(id) : undefined} />
      </form>
    </Sheet>
  );
}

/** Add or edit a discount (FR-13, FR-15). */
export function DiscountSheet({
  currency,
  start,
  preview,
  onClose,
  onSave,
  onDelete,
}: SheetProps<Discount>) {
  const [id] = useState(() => start?.id ?? newId());
  const [equal, setEqual] = useState(start?.split === "equal");
  const form = useAdjustment(start, currency, "fixed");
  const { label, value, mode } = form;
  const next: Discount | null = value && {
    id,
    label,
    value,
    split: equal ? "equal" : "proportional",
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={start ? en.extras.editDiscount : en.extras.addDiscount}
      keepTyped
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (next) onSave(next);
          else form.fail();
        }}
        className="flex flex-col gap-4"
      >
        <Fields
          form={form}
          currency={currency}
          labelHint={en.extras.labelHintDiscount}
          effect={next && fill(en.extras.takesOff, { amount: preview(next) })}
        />
        {mode === "fixed" && (
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-body font-bold">{en.extras.splitEqual}</span>
            <input
              type="checkbox"
              role="switch"
              checked={equal}
              onChange={(e) => setEqual(e.target.checked)}
              className="toggle"
            />
          </label>
        )}
        {!(mode === "fixed" && equal) && (
          <p className={detailText}>{en.extras.splitProportional}</p>
        )}
        <Actions onDelete={start ? () => onDelete(id) : undefined} />
      </form>
    </Sheet>
  );
}
