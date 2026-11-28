import { Critter } from "@/components/mascot/Critter";
import type { AnimalKind } from "@/lib/bill/animals";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import type { Item, ItemShare, PersonResult, Transfer } from "@/lib/calc";

/** "½" for two people, "⅓" style "1/n" for more (FR-22). */
function portion(sharedBy: number): string {
  if (sharedBy <= 1) return "";
  return sharedBy === 2 ? "½" : `1/${sharedBy}`;
}

/** Who pays whom (FR-20). Shared by the editor summary and the public view page. */
export function SettleSection({
  settlement,
  name,
  money,
  emptyText,
}: {
  settlement: Transfer[];
  name: (id: string) => string;
  money: (n: number) => string;
  emptyText: string;
}) {
  return (
    <section
      aria-labelledby="settle-h"
      className="bg-card flex flex-col gap-3 rounded-3xl p-4"
    >
      <h2
        id="settle-h"
        className="font-display text-xl font-bold tracking-[-0.02em]"
      >
        {en.summary.settleTitle}
      </h2>
      {settlement.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {settlement.map((t, i) => (
            <li
              key={i}
              className="bg-soft flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 py-2"
            >
              <span className="font-semibold">
                {fill(en.summary.settleLine, {
                  from: name(t.from),
                  to: name(t.to),
                })}
              </span>
              <span className="font-display font-extrabold tabular-nums">
                {money(t.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">{emptyText}</p>
      )}
    </section>
  );
}

export function PersonCard({
  person,
  name,
  animal,
  itemById,
  money,
  currency,
}: {
  person: PersonResult;
  name: string;
  animal: AnimalKind;
  itemById: Map<string, Item>;
  money: (n: number) => string;
  currency: string;
}) {
  const balance =
    person.balance > 0
      ? fill(en.summary.gets, { amount: money(person.balance) })
      : person.balance < 0
        ? fill(en.summary.pays, { amount: money(-person.balance) })
        : en.summary.even;
  const line = (label: string, amount: number, minus = false) =>
    amount === 0 ? null : (
      <div className="flex justify-between gap-3 text-sm">
        <dt className="text-muted">{label}</dt>
        <dd className="tabular-nums">
          {minus ? "−" : ""}
          {money(amount)}
        </dd>
      </div>
    );

  return (
    <details className="bg-card group rounded-3xl p-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3">
        <Critter kind={animal} size={48} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold">{name}</span>
          <span className="text-muted block text-[13px]">{balance}</span>
        </span>
        <span className="text-right">
          <span className="text-muted block text-[11px] font-semibold tracking-[0.08em] uppercase">
            {en.summary.owes}
          </span>
          <span className="font-display text-xl font-extrabold tabular-nums">
            {currency} {money(person.total)}
          </span>
        </span>
      </summary>
      <div className="border-line mt-3 flex flex-col gap-3 border-t pt-3">
        <ul className="flex flex-col gap-1.5">
          {person.items.map((s: ItemShare) => {
            const item = itemById.get(s.itemId);
            const frac = portion(s.sharedBy);
            return (
              <li key={s.itemId} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  {item?.name ?? "?"}
                  {item && item.quantity > 1 ? ` ×${item.quantity}` : ""}
                  {frac && <span className="text-muted"> {frac}</span>}
                </span>
                <span className="tabular-nums">{money(s.amount)}</span>
              </li>
            );
          })}
        </ul>
        <dl className="border-line flex flex-col gap-1 border-t pt-3">
          {line(en.summary.items, person.itemsSubtotal)}
          {line(en.summary.discount, person.discount, true)}
          {line(en.summary.service, person.service)}
          {line(en.summary.tax, person.tax)}
          {line(en.summary.paid, person.paid)}
        </dl>
      </div>
    </details>
  );
}
