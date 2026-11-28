"use client";

import { useState } from "react";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { formatBillDate } from "@/lib/bill";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import type { DraftExtra, ScanDraft } from "@/lib/scan/draft";
import {
  draftCheck,
  rowsToItems,
  toRows,
  type ReviewRow,
} from "@/lib/scan/review";

const grid =
  "grid grid-cols-[minmax(0,1fr)_52px_96px_44px] items-center gap-1.5";
const field =
  "border-line bg-field text-card-fg h-11 min-w-0 rounded-xl border-2 text-[15px] font-bold outline-none focus:border-current";
const percent = (bp: number) => `${bp / 100}%`;

/**
 * "Check what I read" (FR-45 – FR-48): the owner fixes the title and the
 * rows before anything becomes a bill. Nothing is saved until Continue.
 */
export function ReviewSheet({
  draft,
  lastCurrency,
  onDiscard,
  onContinue,
}: {
  draft: ScanDraft;
  lastCurrency: string;
  onDiscard: () => void;
  onContinue: (checked: ScanDraft) => void;
}) {
  const [place, setPlace] = useState(draft.place);
  const [rows, setRows] = useState<ReviewRow[]>(() => toRows(draft, newId));
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const cur = draft.currency;
  const money = (n: number) => `${cur} ${formatAmount(n, cur)}`;

  const parsed = rowsToItems(rows, cur);
  const bad = new Set(parsed.ok ? [] : parsed.badKeys);
  const checked: ScanDraft | null =
    parsed.ok && parsed.items.length > 0
      ? { ...draft, place, items: parsed.items }
      : null;
  const check = checked ? draftCheck(checked) : null;

  const edit = (key: string, patch: Partial<ReviewRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const n = rows.length;
  const count =
    (n === 1 ? en.scan.reviewCountOne : fill(en.scan.reviewCountOther, { n })) +
    (draft.service && draft.tax
      ? en.scan.reviewExtras
      : draft.service
        ? en.scan.reviewService
        : draft.tax
          ? en.scan.reviewTax
          : "");

  const discount = draft.discounts.reduce((s, d) => s + d.amount, 0);
  const extraLine = (label: string, x: DraftExtra | null) =>
    x && (
      <div className="flex justify-between gap-2">
        <span>
          {label}
          {x.basisPoints ? ` ${percent(x.basisPoints)}` : ""}
        </span>
        <span>{money(x.amount)}</span>
      </div>
    );

  return (
    <Screen color="scan">
      <main className="flex flex-1 flex-col pt-10">
        <section className="bg-card text-card-fg flex flex-1 flex-col gap-2.5 rounded-t-[32px] px-4 pt-3 pb-6 tabular-nums">
          <div className="flex items-center gap-1.5">
            <BillToucan pose="receipt" size={76} />
            <div className="flex-1">
              <h1 className="font-display text-2xl leading-[1.1] font-bold">
                {en.scan.reviewTitle}
              </h1>
              <p className="text-card-sub mt-0.5 text-[13px] font-bold">
                {fill(en.scan.reviewFix, { count })}
              </p>
            </div>
          </div>

          <div className="bg-field flex flex-col gap-1.5 rounded-[18px] p-3">
            <label
              htmlFor="scan-place"
              className="text-card-sub text-[11px] font-extrabold tracking-[0.06em] uppercase"
            >
              {en.scan.placeLabel}
            </label>
            <input
              id="scan-place"
              value={place}
              maxLength={100}
              onChange={(e) => setPlace(e.target.value)}
              autoComplete="off"
              className="border-line bg-card text-card-fg font-display h-11 rounded-xl border-2 px-3 text-lg font-semibold outline-none focus:border-current"
            />
            <dl className="grid grid-cols-2 gap-1.5">
              <div className="border-line flex flex-col rounded-xl border-2 px-2.5 py-1.5">
                <dt className="text-card-sub text-[11px] font-extrabold uppercase">
                  {en.scan.dateLabel}
                </dt>
                <dd className="text-sm font-extrabold">
                  {draft.date ? formatBillDate(draft.date) : en.scan.dateNone}
                </dd>
              </div>
              <div className="border-line flex flex-col rounded-xl border-2 px-2.5 py-1.5">
                <dt className="text-card-sub text-[11px] font-extrabold uppercase">
                  {en.scan.currencyLabel}
                </dt>
                <dd className="text-sm font-extrabold">
                  {fill(
                    draft.currencyFromReceipt
                      ? en.scan.currencyFromReceipt
                      : en.scan.currencyGuess,
                    { currency: cur },
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {draft.currencyFromReceipt && cur !== lastCurrency && (
            <p className="bg-warn-bg text-warn-fg rounded-2xl px-3 py-2.5 text-[13px] leading-snug font-extrabold">
              {fill(en.scan.currencyNote, {
                receipt: cur,
                last: lastCurrency,
              })}
            </p>
          )}

          <div
            aria-hidden="true"
            className={`${grid} text-card-sub px-0.5 text-[11px] font-extrabold tracking-[0.06em] uppercase`}
          >
            <span>{en.scan.colItem}</span>
            <span>{en.scan.colQty}</span>
            <span>{fill(en.scan.colPrice, { currency: cur })}</span>
            <span />
          </div>

          <ul className="flex flex-col gap-1.5">
            {rows.map((r, i) => {
              const num = i + 1;
              const isBad = bad.has(r.key);
              const warn = r.unsure && !isBad;
              return (
                <li
                  key={r.key}
                  className={`flex flex-col gap-1.5 rounded-2xl ${
                    isBad ? "bg-bad-bg p-2" : warn ? "bg-warn-bg p-2" : ""
                  }`}
                >
                  <div className={grid}>
                    <input
                      aria-label={fill(en.scan.itemName, { n: num })}
                      value={r.name}
                      maxLength={100}
                      autoFocus={r.key === focusKey}
                      onChange={(e) =>
                        edit(r.key, { name: e.target.value, unsure: undefined })
                      }
                      autoComplete="off"
                      className={`${field} px-2.5`}
                    />
                    <input
                      aria-label={fill(en.scan.quantity, { n: num })}
                      value={r.quantity}
                      inputMode="numeric"
                      onChange={(e) =>
                        edit(r.key, {
                          quantity: e.target.value,
                          unsure: undefined,
                        })
                      }
                      autoComplete="off"
                      className={`${field} px-1.5 text-center ${
                        r.unsure === "quantity" ? "border-warn-fg" : ""
                      }`}
                    />
                    <input
                      aria-label={fill(en.scan.price, {
                        currency: cur,
                        n: num,
                      })}
                      value={r.price}
                      inputMode="decimal"
                      onChange={(e) =>
                        edit(r.key, {
                          price: e.target.value,
                          unsure: undefined,
                        })
                      }
                      autoComplete="off"
                      className={`${field} px-2 text-right ${
                        r.unsure === "price" ? "border-warn-fg" : ""
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={
                        r.name.trim()
                          ? fill(en.scan.removeRow, { name: r.name.trim() })
                          : fill(en.scan.removeRowEmpty, { n: num })
                      }
                      onClick={() =>
                        setRows((rs) => rs.filter((x) => x.key !== r.key))
                      }
                      className="text-card-sub grid size-11 place-items-center rounded-xl"
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </div>
                  {isBad ? (
                    <span className="text-bad-fg text-xs font-extrabold">
                      {en.scan.badRow}
                    </span>
                  ) : (
                    warn && (
                      <span className="text-warn-fg text-xs font-extrabold">
                        {en.scan.unsure[r.unsure!]}
                      </span>
                    )
                  )}
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => {
              const key = newId();
              setFocusKey(key);
              setRows((rs) => [
                ...rs,
                { key, name: "", quantity: "1", price: "" },
              ]);
            }}
            className="border-line text-card-fg flex h-11 items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed text-sm font-extrabold"
          >
            <Icon name="plus" size={18} />
            {en.scan.addRow}
          </button>

          <div className="bg-field flex flex-col gap-1 rounded-[18px] px-3.5 py-3 text-sm font-bold">
            <div className="flex justify-between gap-2">
              <span>{en.scan.items}</span>
              <span>{check ? money(check.itemsTotal) : "–"}</span>
            </div>
            {extraLine(en.scan.service, draft.service)}
            {extraLine(en.scan.tax, draft.tax)}
            {discount > 0 && (
              <div className="flex justify-between gap-2">
                <span>{en.scan.discount}</span>
                <span>−{money(discount)}</span>
              </div>
            )}
            <div className="border-line flex justify-between gap-2 border-t-2 border-dashed pt-1.5 font-extrabold">
              <span>{en.scan.printedTotal}</span>
              <span>{draft.total === null ? "–" : money(draft.total)}</span>
            </div>
          </div>
          {check && (
            <p
              role="status"
              className={`rounded-[14px] px-3.5 py-2.5 text-sm font-extrabold ${
                check.difference === null
                  ? "bg-field text-card-sub"
                  : check.difference === 0
                    ? "bg-ok-bg text-ok-fg"
                    : "bg-bad-bg text-bad-fg"
              }`}
            >
              {check.difference === null
                ? en.scan.noTotal
                : check.difference === 0
                  ? `✓ ${en.extras.receiptMatch}`
                  : fill(
                      check.difference > 0
                        ? en.extras.receiptMismatchMore
                        : en.extras.receiptMismatchLess,
                      { diff: money(Math.abs(check.difference)) },
                    )}
            </p>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-2">
            {!checked && (
              <p
                role="status"
                className="text-card-sub text-center text-sm font-bold"
              >
                {parsed.ok ? en.scan.needRow : en.scan.fixRows}
              </p>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
              <button
                type="button"
                onClick={onDiscard}
                className="border-line text-card-fg font-display h-[58px] rounded-full border-2 text-[17px] font-semibold"
              >
                {en.scan.discard}
              </button>
              <button
                type="button"
                disabled={!checked}
                onClick={() => checked && onContinue(checked)}
                className="bg-card-fg text-card font-display h-[58px] rounded-full text-lg font-semibold shadow-[0_5px_0_rgba(28,21,48,0.22)] disabled:opacity-60"
              >
                {en.scan.continue}
              </button>
            </div>
            <p className="text-card-sub text-center text-xs font-bold">
              {en.scan.next}
            </p>
          </div>
        </section>
      </main>
    </Screen>
  );
}
