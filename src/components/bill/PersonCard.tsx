import type { ReactNode } from "react";
import { Critter, Sitter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { AmountRow } from "@/components/ui/Parts";
import { card, detailText, smallButton } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import type { Look, Reward } from "@/lib/bill/animals";
import { isPaid, paidCount, settledAmount } from "@/lib/bill/paid";
import type { PaidMark } from "@/lib/bill/payment";
import type { Item, PersonResult, Transfer } from "@/lib/calc";

/** "½" for two people, "1/n" for more (FR-22). */
export function portion(sharedBy: number): string {
  if (sharedBy <= 1) return "";
  return sharedBy === 2 ? "½" : `1/${sharedBy}`;
}

/** Crown for whoever paid the bill, party hat once their share is paid back. */
export function rewardFor(
  person: PersonResult,
  settlement: readonly Transfer[],
  paid: readonly PaidMark[] | undefined,
): Reward | undefined {
  if (person.paid > 0) return "crown";
  const done =
    person.balance < 0 &&
    settledAmount(paid, settlement, person.personId) >= -person.balance;
  return done ? "party" : undefined;
}

/** Who pays whom, with a Paid button per transfer (FR-20, FR-54). */
export function SettleSection({
  guestIds,
  settlement,
  name,
  look,
  money,
  held,
  paid,
  onTogglePaid,
}: {
  guestIds: string[];
  settlement: Transfer[];
  name: (id: string) => string;
  look: (id: string) => Look;
  money: (n: number) => string;
  /** The bill isn't right yet, so the list may still change (FR-20). */
  held: boolean;
  /** Transfers marked paid. Ignored while held. */
  paid?: readonly PaidMark[];
  onTogglePaid: (t: Transfer) => void;
}) {
  const total = settlement.length;
  const done = held ? 0 : paidCount(paid, settlement);
  const allDone = total > 0 && done === total;
  const receivers = [...new Set(settlement.map((t) => t.to))];
  const title = !allDone
    ? en.summary.settleTitle
    : receivers.length === 1
      ? fill(en.summary.settleDone, { name: name(receivers[0]) })
      : en.summary.settleDoneMany;

  return (
    <div className="flex flex-col">
      {allDone && (
        <div
          aria-hidden="true"
          className="party-line flex flex-wrap justify-center gap-1 pt-3"
        >
          {guestIds.map((id) => (
            <Sitter
              key={id}
              {...look(id)}
              reward={receivers.includes(id) ? "crown" : "party"}
              size={guestIds.length > 4 ? 36 : 66}
              chair={false}
            />
          ))}
        </div>
      )}
      <section aria-labelledby="settle-h" className={`${card} px-4 py-3`}>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2
            id="settle-h"
            className="font-display text-head font-semibold [overflow-wrap:anywhere]"
          >
            {title}
          </h2>
          {held ? (
            <span className="bg-warn-bg text-warn-fg text-cap rounded-full px-2 py-0.5 font-semibold">
              {en.summary.notFinalBadge}
            </span>
          ) : (
            total > 0 && (
              <span aria-live="polite" className={detailText}>
                {fill(en.summary.paidCount, { paid: done, total })}
              </span>
            )
          )}
        </div>
        {total === 0 ? (
          <p className={`${detailText} pt-1`}>{en.summary.settleEmpty}</p>
        ) : (
          <ul className="flex flex-col">
            {settlement.map((t, i) => {
              const on = !held && isPaid(paid, t);
              return (
                <li
                  key={i}
                  className="border-line flex min-h-[74px] items-center gap-3 border-b py-2 last:border-0"
                >
                  <Critter
                    {...look(t.from)}
                    reward={on ? "party" : undefined}
                    size={36}
                  />
                  <span
                    className={`flex min-w-0 flex-1 flex-col ${on ? "text-card-sub" : ""}`}
                  >
                    <span className="text-body font-bold [overflow-wrap:anywhere]">
                      {fill(en.summary.settleLine, {
                        from: name(t.from),
                        to: name(t.to),
                      })}
                    </span>
                    <span
                      id={`settle-amount-${i}`}
                      className={`text-body self-start font-black [overflow-wrap:anywhere] ${on ? "line-through" : ""}`}
                    >
                      {money(t.amount)}
                    </span>
                  </span>
                  {!held && (
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={fill(en.summary.markPaidFor, {
                        from: name(t.from),
                        to: name(t.to),
                      })}
                      onClick={() => onTogglePaid(t)}
                      className={
                        on
                          ? "bg-ok-bg text-ok-fg text-detail flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold"
                          : `${smallButton} shrink-0`
                      }
                    >
                      {on && <Icon name="check" size={16} strokeWidth={3} />}
                      {on ? en.summary.paid : en.summary.markPaid}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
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
 * One person's share. The card is the same for everyone; only the circle
 * behind the face has the person's color. Tap it to see the breakdown.
 */
export function PersonCard({
  person,
  name,
  look,
  reward,
  note,
  itemById,
  money,
  open = false,
  children,
}: {
  person: PersonResult;
  name: string;
  look: Look;
  reward?: Reward;
  /** The line under the name: "Owes 28,875". */
  note: string;
  itemById: Map<string, Item>;
  /** Formats an amount without its currency, e.g. "28,875". */
  money: (n: number) => string;
  open?: boolean;
  /** Extra content under the breakdown (the link adds where to pay). */
  children?: ReactNode;
}) {
  return (
    <article>
      <details open={open} className={`${card} group block`}>
        <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
          <Critter {...look} reward={reward} size={44} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body truncate font-bold">{name}</span>{" "}
            <span className={`${detailText} [overflow-wrap:anywhere]`}>
              {note}
            </span>
          </span>{" "}
          <span className="font-display text-head shrink-0 font-semibold">
            {money(person.total)}
          </span>
          <Icon
            name="chevronRight"
            size={20}
            className="shrink-0 transition-transform group-open:rotate-90"
          />
        </summary>
        <div className="flex flex-col gap-3 px-3 pt-0.5 pb-3.5">
          <div className="flex flex-col gap-1">
            {breakdown(person, itemById, money).map((l, i) => (
              <AmountRow key={i} {...l} />
            ))}
            {person.paid > 0 && (
              <AmountRow
                label={en.summary.paidLine}
                amount={money(person.paid)}
                strong
              />
            )}
          </div>
          {children}
        </div>
      </details>
    </article>
  );
}
