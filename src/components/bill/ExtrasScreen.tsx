"use client";

import { useEffect, useId, useState } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import {
  Divider,
  Note,
  Segments,
  SettingRow,
  Title,
  TotalLine,
} from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { PayerDraw } from "./PayerDraw";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { addButton, card, detailText, sheetMain } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  computeBill,
  looksOf,
  paySingle,
  removeCharge,
  removeDiscount,
  setPayerAmount,
  startSplitPayment,
  upsertCharge,
  upsertDiscount,
  type Look,
  type StoredBill,
} from "@/lib/bill";
import type { BillResult, Person } from "@/lib/calc";
import { formatAmount, parseAmount } from "@/lib/money";
import { ChargeSheet, DiscountSheet } from "./AdjustmentSheet";
import { useBill } from "./BillProvider";
import {
  chargeName,
  discountName,
  inputText,
  summaryText,
  valueText,
} from "./extrasText";
import { FaceToggles } from "./FaceToggles";
import { PaySheet, payToText } from "./PaySheet";
import { ReceiptTotalSheet } from "./ReceiptTotalSheet";
import { useFriends } from "./useFriends";

type Kind = "charge" | "discount";
type Open =
  | null
  | { sheet: "list"; kind: Kind }
  | { sheet: "edit"; kind: Kind; id: string | null }
  | { sheet: "receipt" }
  | { sheet: "pay"; personId: string };

/** Who paid, plus tax, discounts and the receipt check (step 3): FR-13 – FR-18. */
export function ExtrasScreen() {
  const { bill, update } = useBill();
  const { savePayTo } = useFriends();
  const [open, setOpen] = useState<Open>(null);
  const result = computeBill(bill);
  const money = (n: number) => formatAmount(n, bill.currency);
  const close = () => setOpen(null);
  const receipt = result.issues.find((i) => i.type === "receiptMismatch");
  const off = receipt?.type === "receiptMismatch" ? receipt.difference : 0;
  const capped = result.issues.some(
    (i) => i.type === "discountExceedsSubtotal",
  );
  const paying =
    open?.sheet === "pay"
      ? bill.people.find((p) => p.id === open.personId)
      : undefined;

  /** The list when there is one, else straight to adding the first. */
  const openKind = (kind: Kind) => {
    const list = kind === "charge" ? bill.charges : bill.discounts;
    setOpen(
      list.length > 0
        ? { sheet: "list", kind }
        : { sheet: "edit", kind, id: null },
    );
  };
  /** Back to the list after a change, unless nothing is left in it. */
  const afterChange = (kind: Kind, next: StoredBill) => {
    update(() => next);
    const list = kind === "charge" ? next.charges : next.discounts;
    setOpen(list.length > 0 ? { sheet: "list", kind } : null);
  };

  return (
    <Screen color="extras">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <StepHeader step={3} backHref="/bill/items" />

        <Title title={en.extras.title} pose="receipt">
          <TotalLine
            label={en.extras.total}
            amount={`${bill.currency} ${money(result.total)}`}
          />
        </Title>
        <div className="workspace">
          <PaidSection
            bill={bill}
            result={result}
            onPayTo={(personId) => setOpen({ sheet: "pay", personId })}
          />

          <section className={`${card} px-4 py-1`}>
            <SettingRow
              title={en.extras.charges}
              sub={summaryText(
                bill.charges.map((c) => ({
                  name: chargeName(c),
                  value: c.value,
                })),
              )}
              value={
                bill.charges.length > 0
                  ? money(result.service + result.tax)
                  : en.extras.add
              }
              onClick={() => openKind("charge")}
            />
            <Divider />
            <SettingRow
              title={en.extras.discounts}
              sub={summaryText(
                bill.discounts.map((d) => ({
                  name: discountName(d),
                  value: d.value,
                })),
              )}
              value={
                bill.discounts.length > 0
                  ? `−${money(result.discount)}`
                  : en.extras.add
              }
              onClick={() => openKind("discount")}
            />
            {capped && (
              <div className="pb-2">
                <Note>{en.extras.discountCapped}</Note>
              </div>
            )}
            <Divider />
            <SettingRow
              title={en.extras.receiptTitle}
              sub={
                bill.receiptTotal == null
                  ? en.extras.receiptSub
                  : off === 0
                    ? `✓ ${en.extras.receiptMatch}`
                    : fill(
                        off > 0
                          ? en.extras.receiptLower
                          : en.extras.receiptHigher,
                        { diff: money(Math.abs(off)) },
                      )
              }
              warn={off !== 0}
              value={
                bill.receiptTotal == null
                  ? en.extras.add
                  : money(bill.receiptTotal)
              }
              onClick={() => setOpen({ sheet: "receipt" })}
            />
          </section>

          <StickyActionBar>
            <PrimaryAction href="/bill/summary">{en.extras.next}</PrimaryAction>
          </StickyActionBar>

          {open?.sheet === "list" && (
            <ListSheet
              key={open.kind}
              kind={open.kind}
              bill={bill}
              result={result}
              capped={capped}
              onClose={close}
              onOpen={(id) => setOpen({ sheet: "edit", kind: open.kind, id })}
            />
          )}
          {open?.sheet === "edit" && open.kind === "charge" && (
            <ChargeSheet
              key={open.id ?? "new"}
              currency={bill.currency}
              start={bill.charges.find((c) => c.id === open.id)}
              startType={
                bill.charges.some((c) => c.type === "service")
                  ? "tax"
                  : "service"
              }
              preview={(c) => {
                const lines = computeBill(upsertCharge(bill, c)).chargeLines;
                const line = lines.find((l) => l.id === c.id);
                return `${bill.currency} ${money(line?.amount ?? 0)}`;
              }}
              onClose={close}
              onSave={(c) => afterChange("charge", upsertCharge(bill, c))}
              onDelete={(id) => afterChange("charge", removeCharge(bill, id))}
            />
          )}
          {open?.sheet === "edit" && open.kind === "discount" && (
            <DiscountSheet
              key={open.id ?? "new"}
              currency={bill.currency}
              start={bill.discounts.find((d) => d.id === open.id)}
              preview={(d) => {
                const lines = computeBill(
                  upsertDiscount(bill, d),
                ).discountLines;
                const line = lines.find((l) => l.id === d.id);
                return `${bill.currency} ${money(line?.amount ?? 0)}`;
              }}
              onClose={close}
              onSave={(d) => afterChange("discount", upsertDiscount(bill, d))}
              onDelete={(id) =>
                afterChange("discount", removeDiscount(bill, id))
              }
            />
          )}
          {open?.sheet === "receipt" && (
            <ReceiptTotalSheet
              bill={bill}
              total={result.total}
              onClose={close}
              onSave={(receiptTotal) => {
                update((b) => ({ ...b, receiptTotal }));
                close();
              }}
            />
          )}
          {paying && (
            <PaySheet
              key={paying.id}
              name={paying.name}
              value={bill.payTo?.[paying.id] ?? []}
              onClose={close}
              onSave={(methods) => {
                savePayTo(paying.id, paying.name, methods);
                close();
              }}
            />
          )}
        </div>
      </main>
    </Screen>
  );
}

/** Every charge or discount on the bill, and the way to add another. */
function ListSheet({
  kind,
  bill,
  result,
  capped,
  onClose,
  onOpen,
}: {
  kind: Kind;
  bill: StoredBill;
  result: BillResult;
  capped: boolean;
  onClose: () => void;
  onOpen: (id: string | null) => void;
}) {
  const { update } = useBill();
  const isCharge = kind === "charge";
  const money = (n: number) => formatAmount(n, bill.currency);
  const lines = isCharge ? result.chargeLines : result.discountLines;
  const amount = (id: string) => lines.find((l) => l.id === id)?.amount ?? 0;
  const rows = isCharge
    ? bill.charges.map((c) => ({
        id: c.id,
        name: chargeName(c),
        sub: valueText(c.value),
        amount: money(amount(c.id)),
      }))
    : bill.discounts.map((d) => ({
        id: d.id,
        name: discountName(d),
        sub: valueText(d.value),
        amount: `−${money(amount(d.id))}`,
      }));
  const hasBoth =
    bill.charges.some((c) => c.type === "tax") &&
    bill.charges.some((c) => c.type === "service");
  return (
    <Sheet
      open
      onClose={onClose}
      title={isCharge ? en.extras.charges : en.extras.discounts}
    >
      <ul className="border-line divide-line flex flex-col divide-y border-y">
        {rows.map((r) => (
          <li key={r.id}>
            <SettingRow
              title={r.name}
              sub={r.sub}
              value={r.amount}
              onClick={() => onOpen(r.id)}
            />
          </li>
        ))}
      </ul>
      {!isCharge && capped && <Note>{en.extras.discountCapped}</Note>}
      <button type="button" onClick={() => onOpen(null)} className={addButton}>
        <Icon name="plus" size={16} strokeWidth={2.6} />
        {isCharge ? en.extras.addCharge : en.extras.addDiscount}
      </button>
      {isCharge && hasBoth && (
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="flex flex-col">
            <span className="text-body font-bold">
              {en.extras.taxOnSubtotal}
            </span>{" "}
            <span className={detailText}>{en.extras.taxOnSubtotalHint}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={bill.taxOnSubtotalOnly}
            onChange={(e) => {
              const on = e.target.checked;
              update((b) => ({ ...b, taxOnSubtotalOnly: on }));
            }}
            className="toggle shrink-0"
          />
        </label>
      )}
      <div className="flex">
        <button type="button" onClick={onClose} className={sheetMain}>
          {en.common.done}
        </button>
      </div>
    </Sheet>
  );
}

/** One payer for everything, or several with their own amounts (FR-17, FR-18). */
function PaidSection({
  bill,
  result,
  onPayTo,
}: {
  bill: StoredBill;
  result: BillResult;
  onPayTo: (personId: string) => void;
}) {
  const { update } = useBill();
  // What is being typed, per person; everything else shows the saved amount.
  const [typed, setTyped] = useState<Record<string, string>>({});
  // The screen stays in memory after leaving it; the bill may change.
  useEffect(() => () => setTyped({}), []);
  const { currency, payment, people } = bill;
  const look = looksOf(people);
  const split = payment.kind === "split";
  const single =
    payment.kind === "single"
      ? (payment.personId ?? people[0]?.id)
      : payment.payers[0]?.personId;
  const paidBy = (id: string) =>
    payment.kind === "split"
      ? (payment.payers.find((p) => p.personId === id)?.amount ?? 0)
      : 0;
  const issue = result.issues.find((i) => i.type === "payerMismatch");
  const off = issue?.type === "payerMismatch" ? issue.difference : 0;
  // The first person without an amount may have paid what is missing.
  const restBy = off < 0 ? people.find((p) => paidBy(p.id) === 0) : undefined;
  const receivers = people.filter((p) =>
    split ? paidBy(p.id) > 0 : p.id === single,
  );

  function type(id: string, raw: string) {
    setTyped((t) => ({ ...t, [id]: raw }));
    const amount = raw.trim() ? parseAmount(raw, currency) : 0;
    if (amount !== null) update((b) => setPayerAmount(b, id, amount));
  }

  function choose(id: string) {
    update((b) => paySingle(b, id));
  }

  function fillRest(person: Person) {
    setTyped((t) => ({ ...t, [person.id]: inputText(-off, currency) }));
    update((b) => setPayerAmount(b, person.id, -off));
  }

  return (
    <section aria-label={en.extras.title} className={`${card} gap-3 p-4`}>
      <Segments
        label={en.extras.title}
        options={[
          { value: "one", label: en.extras.paidOne },
          { value: "several", label: en.extras.paidSeveral },
        ]}
        value={split ? "several" : "one"}
        onChange={(v) => {
          if ((v === "several") === split) return;
          setTyped({});
          update((b) =>
            v === "several"
              ? startSplitPayment(b, result.total)
              : paySingle(b, single ?? b.people[0]?.id ?? ""),
          );
        }}
      />

      {split ? (
        <>
          <ul className="flex flex-col gap-2">
            {people.map((p) => {
              const paid = paidBy(p.id);
              const text =
                typed[p.id] ?? (paid > 0 ? inputText(paid, currency) : "");
              return (
                <PayerRow
                  key={p.id}
                  name={p.name}
                  look={look(p.id)}
                  pays={paid > 0}
                  text={text}
                  invalid={
                    text.trim() !== "" && parseAmount(text, currency) === null
                  }
                  onType={(raw) => type(p.id, raw)}
                />
              );
            })}
          </ul>
          <div role="status">
            {off === 0 ? (
              <Note kind="ok" role={undefined}>
                ✓ {en.extras.paidOk}
              </Note>
            ) : (
              <div className="bg-warn-bg text-warn-fg rounded-inner flex flex-wrap items-center justify-between gap-2 py-2 pr-2 pl-3">
                <span className="text-detail font-semibold">
                  {fill(off < 0 ? en.extras.paidLess : en.extras.paidMore, {
                    diff: `${currency} ${formatAmount(Math.abs(off), currency)}`,
                  })}
                </span>
                {restBy && (
                  <button
                    type="button"
                    onClick={() => fillRest(restBy)}
                    className="border-warn-fg text-detail min-h-11 max-w-full rounded-full border-2 px-3.5 font-semibold [overflow-wrap:anywhere]"
                  >
                    {fill(en.extras.paidRest, { name: restBy.name })}
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {" "}
          <FaceToggles
            people={people}
            look={look}
            isOn={(id) => id === single}
            onToggle={choose}
            labelFor={(name) => fill(en.extras.paidWhole, { name })}
            crownOn
          />
          <PayerDraw people={people} look={look} onPick={choose} />
        </>
      )}

      {receivers.length > 0 && (
        <div className="-mb-2 flex flex-col">
          {receivers.map((p) => (
            <div key={p.id}>
              <Divider />
              <SettingRow
                title={fill(en.pay.details, { name: p.name })}
                sub={payToText(bill.payTo?.[p.id])}
                value={bill.payTo?.[p.id] ? en.extras.edit : en.extras.add}
                onClick={() => onPayTo(p.id)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PayerRow({
  name,
  look,
  pays,
  text,
  invalid,
  onType,
}: {
  name: string;
  look: Look;
  pays: boolean;
  text: string;
  invalid: boolean;
  onType: (raw: string) => void;
}) {
  const id = useId();
  return (
    <li className="flex items-center gap-3">
      <Critter {...look} reward={pays ? "crown" : undefined} size={36} />
      <label htmlFor={id} className="text-body min-w-0 flex-1 font-bold">
        <span aria-hidden="true" className="block truncate">
          {name}
        </span>
        <span className="sr-only">{fill(en.extras.paidAmount, { name })}</span>
      </label>
      <input
        id={id}
        value={text}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        aria-invalid={invalid || undefined}
        onChange={(e) => onType(e.target.value)}
        className="border-line bg-field placeholder:text-card-sub text-body focus:border-card-fg aria-invalid:border-bad-fg h-11 w-[132px] shrink-0 rounded-full border-2 px-4 text-right font-medium outline-none"
      />
    </li>
  );
}
