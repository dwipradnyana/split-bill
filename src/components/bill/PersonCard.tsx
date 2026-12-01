import type { ReactNode } from "react";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { animalStyle, type AnimalKind } from "@/lib/bill/animals";
import { isPaid, paidCount } from "@/lib/bill/paid";
import type { PaidMark } from "@/lib/bill/payment";
import type { Item, PersonResult, Transfer } from "@/lib/calc";

/** "½" for two people, "1/n" for more (FR-22). */
export function portion(sharedBy: number): string {
  if (sharedBy <= 1) return "";
  return sharedBy === 2 ? "½" : `1/${sharedBy}`;
}

/** Who pays whom (FR-20). Shared by the editor summary and the public view page. */
export function SettleSection({
  settlement,
  name,
  animal,
  money,
  emptyText,
  held = false,
  paid,
  onTogglePaid,
  rowAction,
  children,
}: {
  settlement: Transfer[];
  name: (id: string) => string;
  animal: (id: string) => AnimalKind;
  money: (n: number) => string;
  emptyText: string;
  /** Payments don't add up yet, so the list isn't final (FR-20). */
  held?: boolean;
  /** Transfers marked paid (payment-info design). Ignored while held. */
  paid?: readonly PaidMark[];
  /** Owner only: shows a Paid toggle per transfer. Without it, read-only. */
  onTogglePaid?: (t: Transfer) => void;
  /** Read-only extra per row, e.g. Copy amount on the view page. */
  rowAction?: (t: Transfer, isPaid: boolean, index: number) => ReactNode;
  /** Extra rows under the list (the view page adds bill totals). */
  children?: ReactNode;
}) {
  const tracking = !held && settlement.length > 0 && (onTogglePaid || paid);
  const done = tracking ? paidCount(paid, settlement) : 0;
  return (
    <section
      aria-labelledby="settle-h"
      className="bg-card text-card-fg shadow-chunk flex flex-col gap-0.5 rounded-3xl px-4 py-3.5"
    >
      <h2
        id="settle-h"
        className="font-display mb-1 flex flex-wrap items-center gap-2 text-[19px] font-semibold"
      >
        {en.summary.settleTitle}
        {held && (
          <span className="bg-warn-bg text-warn-fg rounded-full px-2 py-0.5 font-sans text-xs font-extrabold">
            {en.summary.notFinalBadge}
          </span>
        )}
        {tracking && (
          <span
            aria-live="polite"
            className="text-card-sub ml-auto font-sans text-[13px] font-extrabold"
          >
            {fill(en.summary.paidCount, {
              paid: done,
              total: settlement.length,
            })}
          </span>
        )}
      </h2>
      {settlement.length > 0 ? (
        <ul className="flex flex-col">
          {settlement.map((t, i) => {
            const on = Boolean(tracking) && isPaid(paid, t);
            return (
              <li
                key={i}
                className={`flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-1 ${i > 0 ? "border-line border-t-2 border-dashed" : ""}`}
              >
                <span
                  className={`flex min-w-0 flex-1 items-center gap-2 ${on ? "opacity-55" : ""}`}
                >
                  <Critter kind={animal(t.from)} size={30} />
                  <span className="font-extrabold">
                    {fill(en.summary.settleLine, {
                      from: name(t.from),
                      to: name(t.to),
                    })}
                  </span>
                  <span
                    id={`settle-amount-${i}`}
                    className={`font-display ml-auto text-lg font-bold ${on ? "line-through" : ""}`}
                  >
                    {money(t.amount)}
                  </span>
                </span>
                {tracking && onTogglePaid ? (
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={fill(en.summary.markPaidFor, {
                      from: name(t.from),
                      to: name(t.to),
                    })}
                    onClick={() => onTogglePaid(t)}
                    className={`flex h-11 items-center gap-1 rounded-full border-2 px-3 text-[13px] font-extrabold ${
                      on
                        ? "border-ok-fg bg-ok-fg text-card"
                        : "border-card-sub text-card-fg border-dashed"
                    }`}
                  >
                    {on && <Icon name="check" size={16} strokeWidth={3} />}
                    {en.summary.markPaid}
                  </button>
                ) : on ? (
                  <span className="bg-ok-fg text-card flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-extrabold">
                    <Icon name="check" size={14} strokeWidth={3} />
                    {en.summary.markPaid}
                  </span>
                ) : (
                  !held && rowAction?.(t, on, i)
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-card-sub text-sm font-bold">{emptyText}</p>
      )}
      {children}
    </section>
  );
}

/** "Paid … · Gets back …" (FR-19). */
export function balanceText(
  person: PersonResult,
  money: (n: number) => string,
): string {
  const paid = money(person.paid);
  if (person.balance > 0)
    return fill(en.summary.paidGets, { paid, amount: money(person.balance) });
  if (person.balance < 0)
    return fill(en.summary.paidOwes, { paid, amount: money(-person.balance) });
  return fill(en.summary.paidEven, { paid });
}

/** Item, discount, service and tax lines for one person (FR-22). */
export function breakdown(
  person: PersonResult,
  itemById: Map<string, Item>,
  money: (n: number) => string,
): { label: string; amount: string }[] {
  const lines = person.items.map((s) => {
    const item = itemById.get(s.itemId);
    const frac = portion(s.sharedBy);
    const qty = item && item.quantity > 1 ? ` ×${item.quantity}` : "";
    return {
      label: `${item?.name ?? "?"}${qty}${frac ? ` ${frac}` : ""}`,
      amount: money(s.amount),
    };
  });
  lines.push({
    label: en.card.subtotal,
    amount: money(person.itemsSubtotal),
  });
  if (person.discount)
    lines.push({
      label: en.summary.discount,
      amount: `−${money(person.discount)}`,
    });
  if (person.service)
    lines.push({ label: en.summary.service, amount: money(person.service) });
  if (person.tax)
    lines.push({ label: en.summary.tax, amount: money(person.tax) });
  return lines;
}

/**
 * One person's share in their animal's color (design Version 3). On the
 * summary it is a plain card; on the view page it expands to the breakdown.
 */
export function PersonCard({
  person,
  name,
  animal,
  itemById,
  money,
  expandable = false,
  open = false,
}: {
  person: PersonResult;
  name: string;
  animal: AnimalKind;
  itemById: Map<string, Item>;
  /** Formats an amount with its currency, e.g. "IDR 51.975". */
  money: (n: number) => string;
  expandable?: boolean;
  open?: boolean;
}) {
  const lines = breakdown(person, itemById, money);
  const gets = person.balance > 0;
  const pill = (
    <span
      className={`self-start rounded-full px-2.5 py-1 text-xs font-extrabold ${
        gets ? "bg-[#1C1530] text-white" : "bg-[rgba(28,21,48,0.12)]"
      }`}
    >
      {balanceText(person, money)}
    </span>
  );
  const header = (
    <span className="flex items-center gap-2.5">
      <Critter kind={animal} size={42} bg="#FFF6E9" />
      <span className="font-display min-w-0 flex-1 truncate text-[19px] font-semibold">
        {name}
      </span>
      <span className="font-display text-[26px] font-bold">
        {money(person.total)}
      </span>
    </span>
  );
  const style = { background: animalStyle(animal).card };
  const box = "rounded-3xl text-[#1C1530] shadow-[0_5px_0_rgba(28,21,48,0.2)]";

  if (expandable) {
    return (
      <details open={open} style={style} className={box}>
        <summary className="flex min-h-[62px] cursor-pointer list-none flex-col justify-center px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
          {header}
        </summary>
        <div className="flex flex-col gap-1 px-4 pb-3.5 text-sm font-bold">
          {lines.map((l, i) => (
            <div key={i} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{l.label}</span>
              <span>{l.amount}</span>
            </div>
          ))}
          <span className="mt-1.5">{pill}</span>
        </div>
      </details>
    );
  }

  return (
    <article style={style} className={`${box} flex flex-col gap-1.5 p-3.5`}>
      {header}
      <span className="text-xs font-bold">
        {lines.map((l) => `${l.label} ${l.amount}`).join(" · ")}
      </span>
      {pill}
    </article>
  );
}
