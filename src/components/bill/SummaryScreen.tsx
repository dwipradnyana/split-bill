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
  isPaid,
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
import { tableAwards } from "./awards";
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
  const [celebrate, setCelebrate] = useState(false);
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

  const awards = tableAwards(bill.people, bill.items);
  const due = settlement.reduce((sum, t) => sum + t.amount, 0);
  const received = settlement.reduce(
    (sum, t) => sum + (isPaid(bill.paid, t) ? t.amount : 0),
    0,
  );

  /** Marks a transfer paid and, for a published bill, updates the link. */
  function onTogglePaid(t: Transfer) {
    setCelebrate(
      !isPaid(bill.paid, t) &&
        paidCount(bill.paid, settlement) === settlement.length - 1,
    );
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
          pose={held ? undefined : settled ? "party" : "calm"}
        >
          <TotalLine
            label={en.summary.billTotal}
            amount={withCode(result.total)}
          />
          {bill.title.trim() && (
            <p className="text-detail font-bold [overflow-wrap:anywhere]">
              {bill.title}
            </p>
          )}
        </Title>
        {!held && due > 0 && (
          <div className="px-1 pb-1">
            <div
              className="text-detail flex flex-wrap justify-between gap-1 font-bold"
              aria-live="polite"
            >
              <span>
                {fill(en.summary.received, { amount: money(received) })}
              </span>
              <span>
                {fill(en.summary.remaining, { amount: money(due - received) })}
              </span>
            </div>
            <div
              aria-hidden="true"
              className="relative mt-2 h-2 rounded-full bg-white/25"
            >
              {settled && celebrate && (
                <span className="settled-sparkles">
                  {Array.from({ length: 12 }, (_, i) => (
                    <i
                      key={i}
                      onAnimationEnd={
                        i === 11 ? () => setCelebrate(false) : undefined
                      }
                      style={{
                        left: 5 + i * 8 + "%",
                        animationDelay: (i % 4) * 45 + "ms",
                      }}
                    />
                  ))}
                </span>
              )}
              <div
                className="payment-progress bg-btn-bg h-full rounded-full"
                style={{ width: (100 * received) / due + "%" }}
              />
            </div>
          </div>
        )}
        <div
          className="workspace"
          data-party={(settled && celebrate) || undefined}
        >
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
              guestIds={bill.people.map((p) => p.id)}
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

          <div className="mt-1 pl-1">
            <h2 className="font-display text-head font-semibold">
              {en.summary.everyoneShare}
            </h2>
            <p className="text-detail text-card-sub">{en.summary.shareHint}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {result.people.map((p, i) => (
              <li key={p.personId}>
                <PersonCard
                  person={p}
                  name={name(p.personId)}
                  look={look(p.personId)}
                  reward={rewardFor(
                    p,
                    settlement,
                    held ? undefined : bill.paid,
                  )}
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

          {!held &&
            (awards.sharing.length > 0 || awards.sampler.length > 0) && (
              <details className="rounded-inner bg-glass px-3">
                <summary className="font-display text-head cursor-pointer py-3 font-semibold">
                  {en.awards.title}
                </summary>
                {(["sharing", "sampler"] as const).map(
                  (kind) =>
                    awards[kind].length > 0 && (
                      <div className="pb-4" key={kind}>
                        <h3 className="font-bold">{en.awards[kind]}</h3>
                        <p className="text-card-sub text-detail">
                          {kind === "sharing"
                            ? en.awards.sharingHint
                            : en.awards.samplerHint}
                        </p>
                        <p className="mt-1 font-semibold [overflow-wrap:anywhere]">
                          {awards[kind].map((p) => p.name).join(", ")}
                        </p>
                      </div>
                    ),
                )}
              </details>
            )}
          <StickyActionBar>
            {unassigned ? (
              <PrimaryAction disabled>{en.summary.needReady}</PrimaryAction>
            ) : (
              <PrimaryAction href="/bill/share">
                {en.summary.share}
              </PrimaryAction>
            )}
          </StickyActionBar>
        </div>
      </main>
    </Screen>
  );
}
