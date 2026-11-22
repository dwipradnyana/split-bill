"use client";

import Link from "next/link";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Avatar } from "@/components/ui/Avatar";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { computeBill, displayTitle } from "@/lib/bill";
import type { Item, ItemShare, PersonResult } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";

/** "½" for two people, "⅓" style "1/n" for more (FR-22). */
function portion(sharedBy: number): string {
  if (sharedBy <= 1) return "";
  return sharedBy === 2 ? "½" : `1/${sharedBy}`;
}

/** Summary (step 4): per-person cards and settlement (FR-19, FR-20). */
export function SummaryScreen() {
  const { bill } = useBill();
  const result = computeBill(bill);
  const money = (n: number) => formatAmount(n, bill.currency);
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  const unassigned = result.issues.some((i) => i.type === "unassignedItems");
  const mismatch = result.issues.some(
    (i) => i.type === "payerMismatch" || i.type === "receiptMismatch",
  );

  return (
    <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
      <StepHeader step={4} backHref="/bill/extras" />

      <div className="px-1 pt-[22px] pb-1">
        <h1 className="font-display text-[32px] leading-tight font-extrabold tracking-[-0.03em]">
          {en.summary.title}
        </h1>
        <p className="text-muted mt-1 text-sm">{displayTitle(bill)}</p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-muted text-[13px] font-semibold">
            {en.summary.billTotal}
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums">
            {bill.currency} {money(result.total)}
          </span>
        </p>
      </div>

      {unassigned && (
        <p
          role="alert"
          className="bg-card text-warn flex items-center justify-between gap-3 rounded-2xl p-4 text-sm font-semibold"
        >
          {en.summary.unassigned}
          <Link href="/bill/items" className="underline">
            {en.summary.fixItems}
          </Link>
        </p>
      )}
      {mismatch && (
        <p className="bg-card text-warn flex items-center justify-between gap-3 rounded-2xl p-4 text-sm font-semibold">
          <span role="status">{en.summary.settleHeld}</span>
          <Link href="/bill/extras" className="shrink-0 underline">
            {en.summary.fixExtras}
          </Link>
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {result.people.map((p, i) => (
          <li key={p.personId}>
            <PersonCard
              person={p}
              name={name(p.personId)}
              first={i === 0}
              itemById={itemById}
              money={money}
              currency={bill.currency}
            />
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="settle-h"
        className="bg-card flex flex-col gap-3 rounded-[28px] p-5"
      >
        <h2
          id="settle-h"
          className="font-display text-xl font-bold tracking-[-0.02em]"
        >
          {en.summary.settleTitle}
        </h2>
        {result.settlement.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {result.settlement.map((t, i) => (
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
          <p className="text-muted text-sm">
            {unassigned || mismatch
              ? en.summary.settleHeld
              : en.summary.settleEmpty}
          </p>
        )}
      </section>

      <StickyActionBar>
        <PrimaryAction
          href="/bill/share"
          disabled={unassigned}
          disabledReason={en.summary.needReady}
        >
          {en.summary.share}
        </PrimaryAction>
      </StickyActionBar>
    </main>
  );
}

function PersonCard({
  person,
  name,
  first,
  itemById,
  money,
  currency,
}: {
  person: PersonResult;
  name: string;
  first: boolean;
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
    <details className="bg-card group rounded-[28px] p-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3">
        <Avatar name={name} size={48} highlight={first} />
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
