"use client";

import { useId, useState } from "react";
import { ItemSheet } from "@/components/bill/ItemSheet";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Icon } from "@/components/ui/Icon";
import {
  AmountRow,
  Note,
  SaysTitle,
  ScreenNote,
  SettingRow,
} from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { Stepper } from "@/components/ui/Stepper";
import {
  addButton,
  card,
  detailText,
  field,
  labelText,
  sheetMain,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { inputText } from "@/components/bill/extrasText";
import { formatBillDate, looksOf, parseItemDraft } from "@/lib/bill";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import type { DraftExtra, ScanDraft } from "@/lib/scan/draft";
import {
  draftCheck,
  rowsToItems,
  toRows,
  type ReviewRow,
} from "@/lib/scan/review";
import { ScanHeader } from "./ScanScreen";

/**
 * "Check what I read" (FR-45 – FR-48): the owner fixes the title, date and
 * rows before anything becomes a bill. Nothing is saved until "Looks right".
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
  const [date, setDate] = useState(draft.date);
  const [rows, setRows] = useState<ReviewRow[]>(() => toRows(draft, newId));
  // null = closed, "new" = adding, otherwise the key of the row being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const cur = draft.currency;
  const money = (n: number) => formatAmount(n, cur);

  const parsed = rowsToItems(rows, cur);
  const bad = new Set(parsed.ok ? [] : parsed.badKeys);
  const checked: ScanDraft | null =
    parsed.ok && parsed.items.length > 0
      ? { ...draft, place, date, items: parsed.items }
      : null;
  const check = checked ? draftCheck(checked) : null;
  const editingRow = rows.find((r) => r.key === editing);

  const patch = (key: string, change: Partial<ReviewRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const discount = draft.discounts.reduce((s, d) => s + d.amount, 0);
  const extra = (label: string, x: DraftExtra | null) =>
    x && (
      <AmountRow
        label={x.basisPoints ? `${label} ${x.basisPoints / 100}%` : label}
        amount={money(x.amount)}
      />
    );

  return (
    <Screen color="scan">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <ScanHeader onClose={onDiscard} />
        <SaysTitle
          title={en.scan.reviewTitle}
          says={en.scan.reviewSays}
          pose="receipt"
        />
        <div className="workspace">
          <section className={`${card} px-4 py-1`}>
            <SettingRow
              prefix={en.scan.details}
              title={place.trim() || en.scan.noPlace}
              sub={fill(
                draft.currencyFromReceipt
                  ? en.scan.metaFromReceipt
                  : en.scan.metaGuess,
                {
                  date: date ? formatBillDate(date) : en.scan.today,
                  currency: cur,
                },
              )}
              value={en.scan.edit}
              onClick={() => setDetailsOpen(true)}
            />
          </section>

          {draft.currencyFromReceipt && cur !== lastCurrency && (
            <ScreenNote>
              {fill(en.scan.currencyNote, { receipt: cur, last: lastCurrency })}
            </ScreenNote>
          )}

          <section className={`${card} gap-1 px-4 py-3`}>
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-head font-semibold">
                {rows.length === 1
                  ? en.scan.countOne
                  : fill(en.scan.countOther, { n: rows.length })}
              </h2>
              <span className={detailText}>{en.scan.tapToEdit}</span>
            </div>
            <ul className="flex flex-col gap-1">
              {rows.map((r, i) => (
                <li key={r.key}>
                  <Row
                    row={r}
                    n={i + 1}
                    bad={bad.has(r.key)}
                    currency={cur}
                    onEdit={() => setEditing(r.key)}
                    onQuantity={(quantity) => patch(r.key, { quantity })}
                  />
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setEditing("new")}
              className={`${addButton} mt-2`}
            >
              <Icon name="plus" size={16} strokeWidth={2.6} />
              {en.scan.addRow}
            </button>
          </section>

          <section className={`${card} gap-1 px-4 py-3`}>
            <AmountRow
              label={en.scan.items}
              amount={check ? money(check.itemsTotal) : "–"}
            />
            {extra(en.scan.service, draft.service)}
            {extra(en.scan.tax, draft.tax)}
            {discount > 0 && (
              <AmountRow
                label={en.scan.discount}
                amount={`−${money(discount)}`}
              />
            )}
            <AmountRow
              label={en.scan.printedTotal}
              amount={
                draft.total === null ? "–" : `${cur} ${money(draft.total)}`
              }
              strong
            />
            {check && (
              <div className="flex flex-col pt-2">
                {check.difference === null ? (
                  <p role="status" className={detailText}>
                    {en.scan.noTotal}
                  </p>
                ) : check.difference === 0 ? (
                  <Note kind="ok">✓ {en.extras.receiptMatch}</Note>
                ) : (
                  <Note>
                    {fill(
                      check.difference > 0
                        ? en.extras.receiptMismatchMore
                        : en.extras.receiptMismatchLess,
                      { diff: `${cur} ${money(Math.abs(check.difference))}` },
                    )}
                  </Note>
                )}
              </div>
            )}
          </section>

          <StickyActionBar>
            {!checked && (
              <p role="status" className="text-detail text-center font-medium">
                {parsed.ok ? en.scan.needRow : en.scan.fixRows}
              </p>
            )}
            <div className="flex gap-2">
              <PrimaryAction second className="shrink-0" onClick={onDiscard}>
                {en.scan.discard}
              </PrimaryAction>
              <PrimaryAction
                className="min-w-0 flex-1"
                disabled={!checked}
                onClick={() => checked && onContinue(checked)}
              >
                {en.scan.continue}
              </PrimaryAction>
            </div>
          </StickyActionBar>

          {detailsOpen && (
            <ReceiptDetails
              place={place}
              date={date}
              onClose={() => setDetailsOpen(false)}
              onSave={(newPlace, newDate) => {
                setPlace(newPlace);
                setDate(newDate);
                setDetailsOpen(false);
              }}
            />
          )}
          {editing && (
            <ItemSheet
              key={editing}
              currency={cur}
              people={[]}
              look={looksOf([])}
              start={editingRow && { ...editingRow, assignedTo: [] }}
              onClose={() => setEditing(null)}
              onSave={(f, another) => {
                const fields = {
                  name: f.name,
                  price: inputText(f.unitPrice, cur),
                  quantity: String(f.quantity),
                  unsure: undefined,
                };
                if (editingRow) patch(editingRow.key, fields);
                else setRows((rs) => [...rs, { key: newId(), ...fields }]);
                if (!another) setEditing(null);
              }}
              onDelete={() => {
                setRows((rs) => rs.filter((r) => r.key !== editing));
                setEditing(null);
              }}
            />
          )}
        </div>
      </main>
    </Screen>
  );
}

/** One line of the receipt. Yellow asks for a look, red has to be fixed. */
function Row({
  row,
  n,
  bad,
  currency,
  onEdit,
  onQuantity,
}: {
  row: ReviewRow;
  n: number;
  bad: boolean;
  currency: string;
  onEdit: () => void;
  onQuantity: (quantity: string) => void;
}) {
  const money = (x: number) => formatAmount(x, currency);
  const item = parseItemDraft(row, currency);
  const name = row.name.trim() || en.scan.noName;
  const askQuantity = row.unsure === "quantity";
  const question = bad
    ? en.scan.badRow
    : row.unsure && fill(en.scan.unsure[row.unsure], { n: row.quantity });
  const quiet = question ? "text-detail font-medium" : detailText;
  const line = (
    <button
      type="button"
      onClick={onEdit}
      className="flex min-h-[52px] w-full items-center gap-3 text-left"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="sr-only">{fill(en.scan.editRow, { name, n })}</span>
        <span
          aria-hidden="true"
          className="text-body font-bold [overflow-wrap:anywhere]"
        >
          {name}
        </span>
        {item.ok && (
          <span className={quiet}>
            {askQuantity
              ? fill(en.scan.rowEach, { price: money(item.item.unitPrice) })
              : fill(en.scan.rowMeta, {
                  quantity: item.item.quantity,
                  price: money(item.item.unitPrice),
                })}
          </span>
        )}
      </span>{" "}
      <span className="font-display text-body shrink-0 font-semibold">
        {item.ok ? money(item.item.unitPrice * item.item.quantity) : "–"}
      </span>
      <Icon name="pencil" size={18} className="shrink-0" />
    </button>
  );
  if (!question) return line;
  return (
    <div
      className={`rounded-inner flex flex-col gap-1 px-3 py-2 ${
        bad ? "bg-bad-bg text-bad-fg" : "bg-warn-bg text-warn-fg"
      }`}
    >
      {line}
      <div className="flex min-h-8 items-center justify-between gap-2">
        <span className="text-detail font-semibold">{question}</span>
        {askQuantity && (
          <Stepper
            label={fill(en.scan.quantityOf, { name })}
            value={row.quantity}
            onChange={onQuantity}
            less={fill(en.scan.less, { name })}
            more={fill(en.scan.more, { name })}
            invalid={bad}
            warn
          />
        )}
      </div>
    </div>
  );
}

/** Title and date of the receipt. The currency is settled on Setup (FR-48). */
function ReceiptDetails({
  place: startPlace,
  date: startDate,
  onClose,
  onSave,
}: {
  place: string;
  date: string | null;
  onClose: () => void;
  onSave: (place: string, date: string | null) => void;
}) {
  const [place, setPlace] = useState(startPlace);
  const [date, setDate] = useState(startDate ?? "");
  const ids = { place: useId(), date: useId() };
  return (
    <Sheet open onClose={onClose} title={en.scan.details} keepTyped>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(place, date || null);
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.place} className={labelText}>
            {en.scan.placeLabel}
          </label>
          <input
            id={ids.place}
            value={place}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setPlace(e.target.value)}
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.date} className={labelText}>
            {en.scan.dateLabel}
          </label>
          <input
            id={ids.date}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${field} appearance-none`}
          />
        </div>
        <div className="flex">
          <button type="submit" className={sheetMain}>
            {en.common.save}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
