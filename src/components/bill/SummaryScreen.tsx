"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { BillToucan } from "@/components/mascot/BillToucan";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { animalFor, computeBill, prunePaid, togglePaid } from "@/lib/bill";
import type { Item, Transfer } from "@/lib/calc";
import { updateOnServer } from "@/lib/publish/client";
import { applyPublished, createLinkSync } from "@/lib/publish/linkSync";
import { paidNotSentText } from "@/components/share/publishErrors";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";
import { PersonCard, SettleSection } from "./PersonCard";

const notice =
  "bg-warn-bg text-warn-fg flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[20px] px-3.5 py-3 text-sm leading-[1.4] font-extrabold";

/** Summary (step 4, "Here's the damage!"): per-person cards and settlement (FR-19, FR-20). */
export function SummaryScreen() {
  const { bill, update, latest } = useBill();
  const [notSent, setNotSent] = useState<string | null>(null);
  const sync = useRef<ReturnType<typeof createLinkSync>>(null);
  sync.current ??= createLinkSync({
    latest,
    send: updateOnServer,
    onResult: (r) => {
      if (!r.ok) return setNotSent(paidNotSentText(r.error));
      setNotSent(null);
      update((b) => applyPublished(b, r.value));
    },
  });
  const result = computeBill(bill);
  const money = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency)}`;
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const animal = (id: string) => {
    const i = bill.people.findIndex((p) => p.id === id);
    return animalFor(bill.people[i] ?? {}, Math.max(i, 0));
  };
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  const unassigned = result.issues.some((i) => i.type === "unassignedItems");
  const payer = result.issues.find((i) => i.type === "payerMismatch");
  const receipt = result.issues.some((i) => i.type === "receiptMismatch");
  const held = unassigned || Boolean(payer) || receipt;

  /** Marks a transfer paid and, for a published bill, updates the link. */
  function onTogglePaid(t: Transfer) {
    update((b) => prunePaid(togglePaid(b, t)));
    setNotSent(null);
    sync.current?.request();
  }

  return (
    <Screen color="summary">
      <main className="flex flex-1 flex-col gap-2.5 px-4 pt-[18px]">
        <StepHeader step={4} backHref="/bill/extras" />

        <div className="flex items-center justify-between">
          <div className="pl-1">
            <h1 className="font-display text-[34px] leading-[1.02] font-bold">
              {en.summary.titleTop}
              <br />
              {en.summary.titleBottom}
            </h1>
            <p className="text-sub mt-1.5 text-sm font-bold">
              {en.summary.billTotal}{" "}
              <b className="font-display text-fg text-xl">
                {money(result.total)}
              </b>
            </p>
          </div>
          {held ? (
            <BillToucan
              pose="think"
              size={124}
              label="Bill the toucan thinking"
            />
          ) : (
            <BillToucan
              pose="party"
              size={124}
              label="Bill the toucan celebrating"
            />
          )}
        </div>

        {unassigned && (
          <p role="alert" className={notice}>
            {en.summary.unassigned}
            <Link href="/bill/items" className="underline">
              {en.summary.fixItems}
            </Link>
          </p>
        )}
        {payer && payer.type === "payerMismatch" && (
          <p className={notice}>
            <span role="status">
              {fill(
                payer.difference < 0
                  ? en.summary.paymentsShort
                  : en.summary.paymentsOver,
                { diff: money(Math.abs(payer.difference)) },
              )}
            </span>
            <Link href="/bill/extras" className="underline">
              {en.summary.fixPayments}
            </Link>
          </p>
        )}
        {receipt && (
          <p className={notice}>
            <span role="status">{en.summary.receiptOff}</span>
            <Link href="/bill/extras" className="underline">
              {en.summary.fixExtras}
            </Link>
          </p>
        )}

        <ul className="flex flex-col gap-2.5">
          {result.people.map((p) => (
            <li key={p.personId}>
              <PersonCard
                person={p}
                name={name(p.personId)}
                animal={animal(p.personId)}
                itemById={itemById}
                money={money}
              />
            </li>
          ))}
        </ul>

        <SettleSection
          settlement={result.settlement}
          name={name}
          animal={animal}
          money={money}
          held={held}
          emptyText={held ? en.summary.settleHeld : en.summary.settleEmpty}
          paid={bill.paid}
          onTogglePaid={held ? undefined : onTogglePaid}
        />
        {notSent && (
          <p role="status" className={notice}>
            {notSent}
          </p>
        )}

        <StickyActionBar>
          {unassigned ? (
            <PrimaryAction disabled>{en.summary.needReady}</PrimaryAction>
          ) : (
            <PrimaryAction href="/bill/share">{en.summary.share}</PrimaryAction>
          )}
        </StickyActionBar>
      </main>
    </Screen>
  );
}
