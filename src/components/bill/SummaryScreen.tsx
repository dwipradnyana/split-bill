"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { paidNotSentText } from "@/components/share/publishErrors";
import { BillNote, ScreenNote, Title, TotalLine } from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { StepHeader } from "@/components/ui/StepHeader";
import { smallSolid } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  computeBill,
  looksOf,
  paidCount,
  prunePaid,
  settledAmount,
  togglePaid,
} from "@/lib/bill";
import type { Item, Transfer } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { updateOnServer } from "@/lib/publish/client";
import { applyPublished, createLinkSync } from "@/lib/publish/linkSync";
import { useBill } from "./BillProvider";
import { balanceText, paidSoFarText } from "./notes";
import { PersonCard, rewardFor, SettleSection } from "./PersonCard";

const fix = (href: string, label: string) => (
  <Link href={href} className={smallSolid}>
    {label}
  </Link>
);

/** Summary (step 4): who pays whom, then everyone's share (FR-19, FR-20). */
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
  const { settlement } = result;
  const money = (n: number) => formatAmount(n, bill.currency);
  const withCode = (n: number) => `${bill.currency} ${money(n)}`;
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const look = looksOf(bill.people);
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  const unassigned = result.issues.some((i) => i.type === "unassignedItems");
  const payer = result.issues.find((i) => i.type === "payerMismatch");
  const receipt = result.issues.find((i) => i.type === "receiptMismatch");
  // Without every item and payment there is nothing to say about who owes
  // whom; a receipt that is a bit off only makes it provisional.
  const unknown = unassigned || Boolean(payer);
  const held = unknown || Boolean(receipt);
  const settled =
    !held &&
    settlement.length > 0 &&
    paidCount(bill.paid, settlement) === settlement.length;

  /** Marks a transfer paid and, for a published bill, updates the link. */
  function onTogglePaid(t: Transfer) {
    update((b) => prunePaid(togglePaid(b, t)));
    setNotSent(null);
    sync.current?.request();
  }

  return (
    <Screen color="summary">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <StepHeader step={4} backHref="/bill/extras" />

        <Title
          title={
            held
              ? en.summary.titleHeld
              : settled
                ? en.summary.titleSettled
                : en.summary.title
          }
          // While something needs fixing, Bill says so in the note below.
          pose={held ? undefined : "party"}
        >
          <TotalLine
            label={en.summary.billTotal}
            amount={withCode(result.total)}
          />
        </Title>

        {unassigned && (
          <BillNote action={fix("/bill/items", en.summary.fixItems)}>
            {en.summary.unassigned}
          </BillNote>
        )}
        {payer?.type === "payerMismatch" && !unassigned && (
          <BillNote action={fix("/bill/extras", en.summary.fixPayments)}>
            {fill(
              payer.difference < 0
                ? en.summary.paymentsShort
                : en.summary.paymentsOver,
              { diff: withCode(Math.abs(payer.difference)) },
            )}
          </BillNote>
        )}
        {receipt?.type === "receiptMismatch" && !unknown && (
          <BillNote action={fix("/bill/extras", en.summary.fixExtras)}>
            {fill(en.summary.receiptOff, {
              diff: withCode(Math.abs(receipt.difference)),
            })}
          </BillNote>
        )}

        {!unknown && (
          <SettleSection
            settlement={settlement}
            name={name}
            look={look}
            money={withCode}
            held={held}
            paid={bill.paid}
            onTogglePaid={onTogglePaid}
          />
        )}
        {notSent && <ScreenNote>{notSent}</ScreenNote>}

        <h2 className="font-display text-head mt-1 pl-1 font-semibold">
          {en.summary.everyoneShare}
        </h2>
        <ul className="flex flex-col gap-2">
          {result.people.map((p, i) => (
            <li key={p.personId}>
              <PersonCard
                person={p}
                name={name(p.personId)}
                look={look(p.personId)}
                reward={rewardFor(p, settlement, held ? undefined : bill.paid)}
                note={
                  unknown
                    ? paidSoFarText(p, money)
                    : balanceText(
                        p,
                        money,
                        held
                          ? 0
                          : settledAmount(bill.paid, settlement, p.personId),
                      )
                }
                itemById={itemById}
                money={money}
                open={i === 0}
              />
            </li>
          ))}
        </ul>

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
