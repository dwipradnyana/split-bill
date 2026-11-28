"use client";

import Link from "next/link";
import { StickyActionBar } from "@/components/StickyActionBar";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { animalFor, computeBill, displayTitle } from "@/lib/bill";
import type { Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";
import { PersonCard, SettleSection } from "./PersonCard";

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
        <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
          {en.summary.title}
        </h1>
        <p className="text-muted mt-1 text-sm">{displayTitle(bill)}</p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-muted text-[13px] font-semibold">
            {en.summary.billTotal}
          </span>
          <span className="font-display text-xl font-extrabold tabular-nums">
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
              animal={animalFor(
                bill.people.find((x) => x.id === p.personId) ?? {},
                i,
              )}
              itemById={itemById}
              money={money}
              currency={bill.currency}
            />
          </li>
        ))}
      </ul>

      <SettleSection
        settlement={result.settlement}
        name={name}
        money={money}
        emptyText={
          unassigned || mismatch
            ? en.summary.settleHeld
            : en.summary.settleEmpty
        }
      />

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
