"use client";

import { useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  computeBill,
  parseAdjustment,
  paySingle,
  removeCharge,
  removeDiscount,
  setPayerAmount,
  setReceiptTotal,
  startSplitPayment,
  upsertCharge,
  upsertDiscount,
  type StoredBill,
} from "@/lib/bill";
import type { AdjustmentValue, Charge, Discount } from "@/lib/calc";
import { newId } from "@/lib/id";
import { formatAmount, parseAmount } from "@/lib/money";
import { useBill } from "./BillProvider";

function percentText(basisPoints: number): string {
  return `${Number((basisPoints / 100).toFixed(2))}%`;
}

function valueText(value: AdjustmentValue, currency: string): string {
  return value.kind === "percent"
    ? percentText(value.basisPoints)
    : `${currency} ${formatAmount(value.amount, currency)}`;
}

/** Plain number for an input, e.g. 5000 IDR → "5000", 1250 USD → "12.50". */
function inputText(minor: number, currency: string): string {
  return formatAmount(minor, currency, "en-US").replace(/,/g, "");
}

type Editing =
  | null
  | { kind: "charge"; id: string | null }
  | { kind: "discount"; id: string | null };

/** Extras & who paid (step 3): FR-13 – FR-18. */
export function ExtrasScreen() {
  const { bill, update } = useBill();
  const [editing, setEditing] = useState<Editing>(null);
  const result = computeBill(bill);
  const money = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency)}`;
  const hasTax = bill.charges.some((c) => c.type === "tax");
  const hasService = bill.charges.some((c) => c.type === "service");

  const section = "bg-card flex flex-col gap-3 rounded-[28px] p-5";
  const h2 = "font-display text-xl font-bold tracking-[-0.02em]";

  return (
    <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
      <StepHeader step={3} backHref="/bill/items" />

      <div className="px-1 pt-[22px] pb-1">
        <h1 className="font-display text-[32px] leading-tight font-extrabold tracking-[-0.03em]">
          {en.extras.title}
        </h1>
        <p className="mt-2 flex items-baseline gap-2" aria-live="polite">
          <span className="text-muted text-[13px] font-semibold">
            {en.extras.total}
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums">
            {money(result.total)}
          </span>
        </p>
      </div>

      <section className={section} aria-labelledby="charges-h">
        <h2 id="charges-h" className={h2}>
          {en.extras.charges}
        </h2>
        {bill.charges.length === 0 && (
          <p className="text-muted text-sm">{en.extras.noCharges}</p>
        )}
        <ul className="flex flex-col gap-2">
          {bill.charges.map((c) => (
            <li key={c.id}>
              <RowButton
                title={
                  c.label ||
                  (c.type === "tax" ? en.extras.tax : en.extras.service)
                }
                detail={valueText(c.value, bill.currency)}
                amount={
                  result.chargeLines.find((l) => l.id === c.id)?.amount ?? 0
                }
                money={money}
                onClick={() => setEditing({ kind: "charge", id: c.id })}
              />
            </li>
          ))}
        </ul>
        <AddButton
          label={en.extras.addCharge}
          onClick={() => setEditing({ kind: "charge", id: null })}
        />
        {hasTax && hasService && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={bill.taxOnSubtotalOnly}
              onChange={(e) =>
                update((b) => ({ ...b, taxOnSubtotalOnly: e.target.checked }))
              }
              className="accent-accent size-6"
            />
            {en.extras.taxOnSubtotal}
          </label>
        )}
      </section>

      <section className={section} aria-labelledby="discounts-h">
        <h2 id="discounts-h" className={h2}>
          {en.extras.discounts}
        </h2>
        {bill.discounts.length === 0 && (
          <p className="text-muted text-sm">{en.extras.noDiscounts}</p>
        )}
        <ul className="flex flex-col gap-2">
          {bill.discounts.map((d) => (
            <li key={d.id}>
              <RowButton
                title={d.label || en.extras.discount}
                detail={valueText(d.value, bill.currency)}
                amount={
                  -(
                    result.discountLines.find((l) => l.id === d.id)?.amount ?? 0
                  )
                }
                money={money}
                onClick={() => setEditing({ kind: "discount", id: d.id })}
              />
            </li>
          ))}
        </ul>
        <AddButton
          label={en.extras.addDiscount}
          onClick={() => setEditing({ kind: "discount", id: null })}
        />
        {result.issues.some((i) => i.type === "discountExceedsSubtotal") && (
          <p role="status" className="text-warn text-[13px] font-semibold">
            {en.extras.discountCapped}
          </p>
        )}
      </section>

      <ReceiptSection bill={bill} result={result} section={section} h2={h2} />

      <PaidSection bill={bill} result={result} section={section} h2={h2} />

      <StickyActionBar>
        <PrimaryAction href="/bill/summary">{en.extras.next}</PrimaryAction>
      </StickyActionBar>

      {editing?.kind === "charge" && (
        <ChargeSheet
          key={editing.id ?? "new"}
          currency={bill.currency}
          charge={bill.charges.find((c) => c.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(c) => {
            update((b) => upsertCharge(b, c));
            setEditing(null);
          }}
          onDelete={(id) => {
            update((b) => removeCharge(b, id));
            setEditing(null);
          }}
        />
      )}
      {editing?.kind === "discount" && (
        <DiscountSheet
          key={editing.id ?? "new"}
          currency={bill.currency}
          discount={bill.discounts.find((d) => d.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(d) => {
            update((b) => upsertDiscount(b, d));
            setEditing(null);
          }}
          onDelete={(id) => {
            update((b) => removeDiscount(b, id));
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}

function RowButton({
  title,
  detail,
  amount,
  money,
  onClick,
}: {
  title: string;
  detail: string;
  amount: number;
  money: (n: number) => string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-soft flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left"
    >
      <span className="min-w-0">
        <span className="block truncate font-bold">{title}</span>
        <span className="text-muted block text-[13px]">{detail}</span>
      </span>
      <span className="font-display shrink-0 font-extrabold tabular-nums">
        {amount < 0 ? `−${money(-amount)}` : money(amount)}
      </span>
    </button>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="border-line flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed font-bold"
    >
      <Icon name="plus" size={18} strokeWidth={2.4} />
      {label}
    </button>
  );
}

/** Optional printed total, compared with the app's total (FR-16). */
function ReceiptSection({
  bill,
  result,
  section,
  h2,
}: {
  bill: StoredBill;
  result: ReturnType<typeof computeBill>;
  section: string;
  h2: string;
}) {
  const { update } = useBill();
  const id = useId();
  const [text, setText] = useState(
    bill.receiptTotal == null
      ? ""
      : inputText(bill.receiptTotal, bill.currency),
  );
  const [invalid, setInvalid] = useState(false);
  const mismatch = result.issues.find((i) => i.type === "receiptMismatch");
  const diff = (n: number) =>
    `${bill.currency} ${formatAmount(Math.abs(n), bill.currency)}`;

  return (
    <section className={section} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className={h2}>
        {en.extras.receiptTitle}
      </h2>
      <p className="text-muted text-sm">{en.extras.receiptHint}</p>
      <label htmlFor={id} className="text-muted px-2 text-[13px] font-semibold">
        {fill(en.extras.receiptLabel, { currency: bill.currency })}
      </label>
      <input
        id={id}
        value={text}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          setText(e.target.value);
          const next = setReceiptTotal(bill, e.target.value);
          setInvalid(next === null);
          if (next) update((b) => setReceiptTotal(b, e.target.value) ?? b);
        }}
        className="bg-soft h-13 rounded-full px-[18px] text-base outline-none"
      />
      {invalid ? (
        <p role="alert" className="text-warn text-[13px] font-semibold">
          {en.extras.receiptInvalid}
        </p>
      ) : mismatch && mismatch.type === "receiptMismatch" ? (
        <p role="status" className="text-warn text-[13px] font-semibold">
          {fill(
            mismatch.difference > 0
              ? en.extras.receiptMismatchMore
              : en.extras.receiptMismatchLess,
            { diff: diff(mismatch.difference) },
          )}
        </p>
      ) : bill.receiptTotal != null ? (
        <p role="status" className="text-muted text-[13px] font-semibold">
          {en.extras.receiptMatch}
        </p>
      ) : null}
    </section>
  );
}

/** One payer for everything, or several with their own amounts (FR-17, FR-18). */
function PaidSection({
  bill,
  result,
  section,
  h2,
}: {
  bill: StoredBill;
  result: ReturnType<typeof computeBill>;
  section: string;
  h2: string;
}) {
  const { update } = useBill();
  const split = bill.payment.kind === "split";
  const single =
    bill.payment.kind === "single"
      ? (bill.payment.personId ?? bill.people[0]?.id)
      : undefined;
  const mismatch = result.issues.find((i) => i.type === "payerMismatch");
  const chip = (on: boolean) =>
    `h-11 rounded-full px-4 text-sm font-bold ${
      on ? "bg-accent text-on-accent" : "bg-soft text-ink"
    }`;

  return (
    <section className={section} aria-labelledby="paid-h">
      <h2 id="paid-h" className={h2}>
        {en.extras.paidTitle}
      </h2>
      <div className="flex gap-2" role="group" aria-label={en.extras.paidTitle}>
        <button
          type="button"
          aria-pressed={!split}
          onClick={() =>
            update((b) => paySingle(b, single ?? b.people[0]?.id ?? ""))
          }
          className={chip(!split)}
        >
          {en.extras.paidOne}
        </button>
        <button
          type="button"
          aria-pressed={split}
          onClick={() => update((b) => startSplitPayment(b, result.total))}
          className={chip(split)}
        >
          {en.extras.paidSeveral}
        </button>
      </div>

      {!split ? (
        <div className="flex flex-wrap gap-2">
          {bill.people.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === single}
              onClick={() => update((b) => paySingle(b, p.id))}
              className={chip(p.id === single)}
            >
              {p.name}
            </button>
          ))}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {bill.people.map((p) => (
            <li key={p.id}>
              <PayerRow
                bill={bill}
                personId={p.id}
                name={p.name}
                onChange={(amount) =>
                  update((b) => setPayerAmount(b, p.id, amount))
                }
              />
            </li>
          ))}
        </ul>
      )}

      {split &&
        (mismatch && mismatch.type === "payerMismatch" ? (
          <p role="status" className="text-warn text-[13px] font-semibold">
            {fill(
              mismatch.difference < 0
                ? en.extras.paidMismatchLess
                : en.extras.paidMismatchMore,
              {
                diff: `${bill.currency} ${formatAmount(Math.abs(mismatch.difference), bill.currency)}`,
              },
            )}
          </p>
        ) : (
          <p role="status" className="text-muted text-[13px] font-semibold">
            {en.extras.paidOk}
          </p>
        ))}
    </section>
  );
}

function PayerRow({
  bill,
  personId,
  name,
  onChange,
}: {
  bill: StoredBill;
  personId: string;
  name: string;
  onChange: (amount: number) => void;
}) {
  const id = useId();
  const paid =
    bill.payment.kind === "split"
      ? (bill.payment.payers.find((p) => p.personId === personId)?.amount ?? 0)
      : 0;
  const [text, setText] = useState(
    paid > 0 ? inputText(paid, bill.currency) : "",
  );
  const [invalid, setInvalid] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-24 shrink-0 truncate font-semibold">
        {fill(en.extras.paidAmount, { name })}
      </label>
      <input
        id={id}
        value={text}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const amount = raw.trim() ? parseAmount(raw, bill.currency) : 0;
          setInvalid(amount === null);
          if (amount !== null) onChange(amount);
        }}
        className="bg-soft h-12 min-w-0 flex-1 rounded-full px-4 text-base outline-none"
      />
    </div>
  );
}

type SheetProps<T> = {
  currency: string;
  onClose: () => void;
  onSave: (value: T) => void;
  onDelete: (id: string) => void;
};

/** Shared fields: % or fixed amount, typed value. */
function ValueFields({
  currency,
  mode,
  setMode,
  value,
  setValue,
  error,
}: {
  currency: string;
  mode: "percent" | "fixed";
  setMode: (m: "percent" | "fixed") => void;
  value: string;
  setValue: (v: string) => void;
  error: boolean;
}) {
  const id = useId();
  const chip = (on: boolean) =>
    `h-11 flex-1 rounded-full px-4 text-sm font-bold ${
      on ? "bg-accent text-on-accent" : "bg-card text-fg"
    }`;
  return (
    <>
      <div className="flex gap-2" role="group">
        <button
          type="button"
          aria-pressed={mode === "percent"}
          onClick={() => setMode("percent")}
          className={chip(mode === "percent")}
        >
          {en.extras.percent}
        </button>
        <button
          type="button"
          aria-pressed={mode === "fixed"}
          onClick={() => setMode("fixed")}
          className={chip(mode === "fixed")}
        >
          {en.extras.fixed}
        </button>
      </div>
      <label htmlFor={id} className="text-muted px-2 text-[13px] font-semibold">
        {mode === "percent"
          ? en.extras.valuePercent
          : fill(en.extras.valueFixed, { currency })}
      </label>
      <input
        id={id}
        value={value}
        inputMode="decimal"
        autoComplete="off"
        autoFocus
        aria-invalid={error || undefined}
        onChange={(e) => setValue(e.target.value)}
        className="bg-card h-13 rounded-full px-[18px] text-base outline-none"
      />
      {error && (
        <p role="alert" className="text-warn px-2 text-[13px] font-semibold">
          {en.extras.errValue}
        </p>
      )}
    </>
  );
}

function initialValue(
  v: AdjustmentValue | undefined,
  currency: string,
): { mode: "percent" | "fixed"; text: string } {
  if (!v) return { mode: "percent", text: "" };
  return v.kind === "percent"
    ? { mode: "percent", text: String(v.basisPoints / 100) }
    : { mode: "fixed", text: inputText(v.amount, currency) };
}

function Actions({ onDelete }: { onDelete?: () => void }) {
  return (
    <div className={`grid gap-2 ${onDelete ? "grid-cols-2" : ""}`}>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="bg-card text-warn h-13 rounded-full font-bold"
        >
          {en.extras.delete}
        </button>
      )}
      <button
        type="submit"
        className="bg-fg text-bg h-13 rounded-full font-bold"
      >
        {en.common.save}
      </button>
    </div>
  );
}

function ChargeSheet({
  currency,
  charge,
  onClose,
  onSave,
  onDelete,
}: SheetProps<Charge> & { charge?: Charge }) {
  const init = initialValue(charge?.value, currency);
  const [type, setType] = useState<Charge["type"]>(charge?.type ?? "service");
  const [label, setLabel] = useState(charge?.label ?? "");
  const [mode, setMode] = useState(init.mode);
  const [text, setText] = useState(init.text);
  const [error, setError] = useState(false);
  const labelId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAdjustment({ mode, value: text }, currency);
    if (!value) return setError(true);
    onSave({ id: charge?.id ?? newId(), type, label, value });
  }
  const chip = (on: boolean) =>
    `h-11 flex-1 rounded-full px-4 text-sm font-bold ${
      on ? "bg-accent text-on-accent" : "bg-card text-fg"
    }`;

  return (
    <Sheet
      open
      onClose={onClose}
      title={charge ? en.extras.editCharge : en.extras.addCharge}
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div className="flex gap-2" role="group" aria-label={en.extras.type}>
          {(["service", "tax"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={chip(type === t)}
            >
              {t === "tax" ? en.extras.tax : en.extras.service}
            </button>
          ))}
        </div>
        <label
          htmlFor={labelId}
          className="text-muted px-2 text-[13px] font-semibold"
        >
          {en.extras.label}
        </label>
        <input
          id={labelId}
          value={label}
          placeholder={en.extras.labelHint}
          autoComplete="off"
          onChange={(e) => setLabel(e.target.value)}
          className="bg-card h-13 rounded-full px-[18px] text-base outline-none"
        />
        <ValueFields
          currency={currency}
          mode={mode}
          setMode={(m) => {
            setMode(m);
            setError(false);
          }}
          value={text}
          setValue={(v) => {
            setText(v);
            setError(false);
          }}
          error={error}
        />
        <Actions onDelete={charge ? () => onDelete(charge.id) : undefined} />
      </form>
    </Sheet>
  );
}

function DiscountSheet({
  currency,
  discount,
  onClose,
  onSave,
  onDelete,
}: SheetProps<Discount> & { discount?: Discount }) {
  const init = initialValue(discount?.value, currency);
  const [label, setLabel] = useState(discount?.label ?? "");
  const [mode, setMode] = useState(init.mode);
  const [text, setText] = useState(init.text);
  const [equal, setEqual] = useState(discount?.split === "equal");
  const [error, setError] = useState(false);
  const labelId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAdjustment({ mode, value: text }, currency);
    if (!value) return setError(true);
    onSave({
      id: discount?.id ?? newId(),
      label,
      value,
      split: equal ? "equal" : "proportional",
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={discount ? en.extras.editDiscount : en.extras.addDiscount}
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label
          htmlFor={labelId}
          className="text-muted px-2 text-[13px] font-semibold"
        >
          {en.extras.label}
        </label>
        <input
          id={labelId}
          value={label}
          placeholder={en.extras.labelHint}
          autoComplete="off"
          onChange={(e) => setLabel(e.target.value)}
          className="bg-card h-13 rounded-full px-[18px] text-base outline-none"
        />
        <ValueFields
          currency={currency}
          mode={mode}
          setMode={(m) => {
            setMode(m);
            setError(false);
          }}
          value={text}
          setValue={(v) => {
            setText(v);
            setError(false);
          }}
          error={error}
        />
        {mode === "fixed" && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={equal}
              onChange={(e) => setEqual(e.target.checked)}
              className="accent-accent size-6"
            />
            {en.extras.splitEqual}
          </label>
        )}
        <Actions
          onDelete={discount ? () => onDelete(discount.id) : undefined}
        />
      </form>
    </Sheet>
  );
}
