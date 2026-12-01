"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  animalFor,
  computeBill,
  parseAdjustment,
  paySingle,
  removeCharge,
  removeDiscount,
  setPayerAmount,
  setReceiptTotal,
  startSplitPayment,
  upsertCharge,
  nameKey,
  setPersonPayTo,
  upsertDiscount,
  type Friend,
  type PaymentMethod,
  type StoredBill,
} from "@/lib/bill";
import type { AdjustmentValue, Charge, Discount } from "@/lib/calc";
import { newId } from "@/lib/id";
import { formatAmount, parseAmount } from "@/lib/money";
import { listFriends } from "@/lib/storage/db";
import { saveFriend } from "@/lib/storage/pending";
import { useBill } from "./BillProvider";
import { PaymentMethodsEditor } from "./PaymentMethodsEditor";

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

  const section =
    "bg-card text-card-fg shadow-chunk flex flex-col gap-2 rounded-3xl p-3.5";
  const h2 = "font-display text-lg font-semibold";

  return (
    <Screen color="extras">
      <main className="flex flex-1 flex-col gap-2.5 px-4 pt-[18px]">
        <StepHeader step={3} backHref="/bill/items" />

        <div className="flex items-center justify-between">
          <div className="pl-1">
            <h1 className="font-display text-[32px] leading-[1.02] font-bold">
              {en.extras.titleTop}
              <br />
              {en.extras.titleBottom}
            </h1>
            <p className="text-sub mt-1 text-sm font-bold" aria-live="polite">
              {en.extras.total}{" "}
              <b className="font-display text-fg text-xl">
                {money(result.total)}
              </b>
            </p>
          </div>
          <BillToucan pose="receipt" size={104} />
        </div>

        <section className={section} aria-labelledby="charges-h">
          <h2 id="charges-h" className={h2}>
            {en.extras.charges}
          </h2>
          {bill.charges.length === 0 && (
            <p className="text-card-sub text-sm font-bold">
              {en.extras.noCharges}
            </p>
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
            <label className="flex min-h-12 items-center justify-between gap-3 pt-1 text-sm font-extrabold">
              {en.extras.taxOnSubtotal}
              <input
                type="checkbox"
                role="switch"
                checked={bill.taxOnSubtotalOnly}
                onChange={(e) =>
                  update((b) => ({ ...b, taxOnSubtotalOnly: e.target.checked }))
                }
                className="toggle"
              />
            </label>
          )}
        </section>

        <section className={section} aria-labelledby="discounts-h">
          <h2 id="discounts-h" className={h2}>
            {en.extras.discounts}
          </h2>
          {bill.discounts.length === 0 && (
            <p className="text-card-sub text-sm font-bold">
              {en.extras.noDiscounts}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {bill.discounts.map((d) => (
              <li key={d.id}>
                <RowButton
                  title={d.label || en.extras.discount}
                  detail={valueText(d.value, bill.currency)}
                  amount={
                    -(
                      result.discountLines.find((l) => l.id === d.id)?.amount ??
                      0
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
            <p role="status" className="text-bad-fg text-[13px] font-extrabold">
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
    </Screen>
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
      className="bg-field flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-left"
    >
      <span className="min-w-0 truncate font-extrabold">
        {title} <span className="text-card-sub font-bold">· {detail}</span>
      </span>
      <span className="shrink-0 font-extrabold">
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
      className="border-line flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed text-sm font-extrabold"
    >
      <Icon name="plus" size={16} strokeWidth={2.6} />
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
      <p className="text-card-sub text-[13px] font-bold">
        {en.extras.receiptHint}
      </p>
      <label htmlFor={id} className="text-card-sub text-[13px] font-extrabold">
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
        className="border-line bg-field h-[46px] rounded-[14px] border-2 px-3.5 text-base font-extrabold outline-none focus:border-current"
      />
      {invalid ? (
        <p role="alert" className="text-bad-fg text-[13px] font-extrabold">
          {en.extras.receiptInvalid}
        </p>
      ) : mismatch && mismatch.type === "receiptMismatch" ? (
        <p
          role="status"
          className="bg-bad-bg text-bad-fg rounded-[14px] px-3 py-2 text-[13px] font-extrabold"
        >
          {fill(
            mismatch.difference > 0
              ? en.extras.receiptMismatchMore
              : en.extras.receiptMismatchLess,
            { diff: diff(mismatch.difference) },
          )}
        </p>
      ) : bill.receiptTotal != null ? (
        <p role="status" className="text-ok-fg text-[13px] font-extrabold">
          ✓ {en.extras.receiptMatch}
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
  const seg = (on: boolean) =>
    `h-11 flex-1 rounded-full text-sm font-extrabold ${
      on ? "bg-card-fg text-card" : "text-card-sub"
    }`;
  const chip = (on: boolean) =>
    `flex h-[42px] items-center gap-1.5 rounded-full border-2 pr-3.5 pl-1.5 text-sm font-extrabold ${
      on
        ? "border-card-fg bg-card-fg text-card"
        : "border-line bg-field text-card-fg"
    }`;
  const payerName = bill.people.find((p) => p.id === single)?.name ?? "";
  const paidSum =
    bill.payment.kind === "split"
      ? bill.payment.payers.reduce((n, p) => n + p.amount, 0)
      : 0;
  const amount = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency)}`;

  return (
    <section className={section} aria-labelledby="paid-h">
      <h2 id="paid-h" className={h2}>
        {en.extras.paidTitle}{" "}
        <span className="text-card-sub font-sans text-[13px] font-bold">
          {fill(en.extras.paidIn, { currency: bill.currency })}
        </span>
      </h2>
      <div
        className="bg-field flex rounded-full p-1"
        role="group"
        aria-label={en.extras.paidTitle}
      >
        <button
          type="button"
          aria-pressed={!split}
          onClick={() =>
            update((b) => paySingle(b, single ?? b.people[0]?.id ?? ""))
          }
          className={seg(!split)}
        >
          {en.extras.paidOne}
        </button>
        <button
          type="button"
          aria-pressed={split}
          onClick={() => update((b) => startSplitPayment(b, result.total))}
          className={seg(split)}
        >
          {en.extras.paidSeveral}
        </button>
      </div>

      {!split ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {bill.people.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === single}
                onClick={() => update((b) => paySingle(b, p.id))}
                className={chip(p.id === single)}
              >
                <Critter kind={animalFor(p, i)} size={28} bg="#FFF6E9" />
                {p.name}
              </button>
            ))}
          </div>
          {payerName && (
            <p className="text-card-sub text-[13px] font-bold">
              {fill(en.extras.paidOneNote, { name: payerName })}
            </p>
          )}
          {single && <PayToEditors bill={bill} personIds={[single]} />}
        </>
      ) : (
        <ul className="flex flex-col gap-2">
          {bill.people.map((p, i) => (
            <li key={p.id}>
              <PayerRow
                bill={bill}
                personId={p.id}
                name={p.name}
                index={i}
                onChange={(amount) =>
                  update((b) => setPayerAmount(b, p.id, amount))
                }
              />
            </li>
          ))}
        </ul>
      )}
      {split && (
        <PayToEditors
          bill={bill}
          personIds={
            bill.payment.kind === "split"
              ? bill.payment.payers
                  .filter((p) => p.amount > 0)
                  .map((p) => p.personId)
              : []
          }
        />
      )}

      {split &&
        (mismatch && mismatch.type === "payerMismatch" ? (
          <p
            role="status"
            className="bg-warn-bg text-warn-fg rounded-[14px] px-3 py-2.5 text-[13px] font-extrabold"
          >
            {fill(
              mismatch.difference < 0
                ? en.extras.paidMismatchLess
                : en.extras.paidMismatchMore,
              {
                paid: amount(paidSum),
                total: amount(result.total),
                diff: amount(Math.abs(mismatch.difference)),
              },
            )}
          </p>
        ) : (
          <p role="status" className="text-ok-fg text-[13px] font-extrabold">
            ✓ {en.extras.paidOk}
          </p>
        ))}
    </section>
  );
}

function PayerRow({
  bill,
  personId,
  name,
  index,
  onChange,
}: {
  bill: StoredBill;
  personId: string;
  name: string;
  index: number;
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
    <div className="flex items-center gap-2">
      <Critter
        kind={animalFor(bill.people[index] ?? {}, index)}
        size={34}
        bg="#FFF6E9"
      />
      <label htmlFor={id} className="min-w-0 flex-1 truncate font-extrabold">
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
        className="border-line bg-field h-11 w-[120px] rounded-[14px] border-2 px-3 text-right text-base font-extrabold outline-none focus:border-current"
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
    `h-11 flex-1 rounded-full px-4 text-sm font-extrabold ${
      on ? "bg-card-fg text-card" : "bg-field text-card-fg"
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
      <label
        htmlFor={id}
        className="text-card-sub px-2 text-[13px] font-extrabold"
      >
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
        className="border-line bg-field h-12 rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current"
      />
      {error && (
        <p role="alert" className="text-bad-fg px-2 text-[13px] font-extrabold">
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
          className="bg-field text-bad-fg font-display h-12 rounded-full text-[17px] font-semibold"
        >
          {en.extras.delete}
        </button>
      )}
      <button
        type="submit"
        className="bg-card-fg text-card font-display h-12 rounded-full text-[17px] font-semibold"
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
    `h-11 flex-1 rounded-full px-4 text-sm font-extrabold ${
      on ? "bg-card-fg text-card" : "bg-field text-card-fg"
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
          className="text-card-sub px-2 text-[13px] font-extrabold"
        >
          {en.extras.label}
        </label>
        <input
          id={labelId}
          value={label}
          placeholder={en.extras.labelHint}
          autoComplete="off"
          onChange={(e) => setLabel(e.target.value)}
          className="border-line bg-field h-12 rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current"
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
          className="text-card-sub px-2 text-[13px] font-extrabold"
        >
          {en.extras.label}
        </label>
        <input
          id={labelId}
          value={label}
          placeholder={en.extras.labelHint}
          autoComplete="off"
          onChange={(e) => setLabel(e.target.value)}
          className="border-line bg-field h-12 rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current"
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
          <label className="flex min-h-11 items-center gap-3 text-sm font-extrabold">
            <input
              type="checkbox"
              checked={equal}
              onChange={(e) => setEqual(e.target.checked)}
              className="size-6 accent-[var(--card-fg)]"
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

/**
 * Payment details for the people who paid (payment-info design). A change is
 * saved on the bill and on the saved friend, so the next bill has it too.
 */
function PayToEditors({
  bill,
  personIds,
}: {
  bill: StoredBill;
  personIds: string[];
}) {
  const { update } = useBill();
  const [friends, setFriends] = useState<Friend[]>([]);
  useEffect(() => {
    listFriends().then(setFriends, () => setFriends([]));
  }, []);

  function change(personId: string, name: string, methods: PaymentMethod[]) {
    update((b) => setPersonPayTo(b, personId, methods));
    const friend = friends.find((f) => nameKey(f.name) === nameKey(name));
    if (!friend) return;
    const saved: Friend = { ...friend, payTo: methods };
    if (methods.length === 0) delete saved.payTo;
    setFriends((fs) => fs.map((f) => (f.id === saved.id ? saved : f)));
    void saveFriend(saved).catch(() => undefined);
  }

  if (personIds.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {personIds.map((id) => {
        const person = bill.people.find((p) => p.id === id);
        if (!person) return null;
        return (
          <PaymentMethodsEditor
            key={id}
            label={fill(en.pay.details, { name: person.name })}
            value={bill.payTo?.[id] ?? []}
            onChange={(m) => change(id, person.name, m)}
          />
        );
      })}
      <p className="text-card-sub text-[13px] font-bold">{en.pay.note}</p>
    </div>
  );
}
