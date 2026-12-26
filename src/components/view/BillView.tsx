import { payersText, payText } from "@/components/bill/notes";
import { PersonCard, rewardFor } from "@/components/bill/PersonCard";
import { AmountRow, ScreenNote, Title } from "@/components/ui/Parts";
import { Screen } from "@/components/ui/Screen";
import { HeaderPill } from "@/components/ui/StepHeader";
import { card } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  displayTitle,
  formatBillDate,
  isPaid,
  looksOf,
  toIsoDate,
} from "@/lib/bill";
import { calculateBill, type Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { snapshotToBill } from "@/lib/publish/snapshot";
import type { Snapshot } from "@/lib/publish/types";
import { PayBlock } from "./PayBlock";

const LOCALE = "en-US";

/** "22 Nov 2026" for an epoch-ms time, in UTC so every viewer sees the same day. */
function formatDay(ms: number): string {
  const d = new Date(ms);
  return formatBillDate(
    toIsoDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())),
  );
}

/**
 * Read-only bill page content (FR-27, FR-28): same figures as the image. A
 * friend taps their own name to see what they had, how much to pay and where.
 * No editing controls, no scripts needed.
 */
export function BillView({
  slug,
  snapshot,
  updatedAt,
  expiresAt,
}: {
  slug: string;
  snapshot: Snapshot;
  updatedAt: number;
  expiresAt: number;
}) {
  const bill = snapshotToBill(snapshot, slug);
  const result = calculateBill(bill);
  const { settlement } = result;
  const money = (n: number) => formatAmount(n, bill.currency, LOCALE);
  const withCode = (n: number) => `${bill.currency} ${money(n)}`;
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const look = looksOf(bill.people);
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  // Same rule as the owner's Summary: not final while payments or the
  // receipt total don't match, so nobody is told to pay yet.
  const paymentsOff = result.issues.some((i) => i.type === "payerMismatch");
  const receiptOff = result.issues.some((i) => i.type === "receiptMismatch");
  const held = paymentsOff || receiptOff;
  const methods = (id: string) =>
    snapshot.payTo?.find((e) => e.personId === id)?.methods ?? [];

  return (
    <Screen color="view">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-4">
        <header className="flex items-center justify-between">
          <span className="font-display text-head font-semibold">
            {en.home.wordmark}
          </span>
          <HeaderPill>{en.view.viewOnly}</HeaderPill>
        </header>

        <Title title={displayTitle(bill)} pose={held ? "think" : "wave"}>
          <p className="font-display text-amount font-semibold">
            {withCode(result.total)}
          </p>
          <p className="text-detail font-medium [overflow-wrap:anywhere]">
            {fill(en.view.meta, {
              date: formatBillDate(bill.date),
              who: payersText(bill.payers, name, bill.people.length, held),
            })}
          </p>
        </Title>
        <div className="workspace">
          {held && (
            <ScreenNote>
              {paymentsOff ? en.view.notFinal : en.view.receiptOff}
            </ScreenNote>
          )}

          <h2 className="font-display text-head mt-1 pl-1 font-semibold">
            {en.view.findYourName}
          </h2>
          <ul className="flex flex-col gap-2">
            {result.people.map((p) => {
              const toPay = held
                ? []
                : settlement.filter(
                    (t) => t.from === p.personId && !isPaid(snapshot.paid, t),
                  );
              return (
                <li key={p.personId}>
                  <PersonCard
                    person={p}
                    name={name(p.personId)}
                    look={look(p.personId)}
                    reward={rewardFor(
                      p,
                      settlement,
                      held ? undefined : snapshot.paid,
                    )}
                    note={
                      held
                        ? en.summary.soFar
                        : payText(p, {
                            settlement,
                            paid: snapshot.paid,
                            name,
                            money,
                            voice: "you",
                          })
                    }
                    itemById={itemById}
                    money={money}
                  >
                    {toPay.map((t) => (
                      <PayBlock
                        key={t.to}
                        transfer={t}
                        currency={bill.currency}
                        money={withCode}
                        name={name}
                        methods={methods(t.to)}
                      />
                    ))}
                  </PersonCard>
                </li>
              );
            })}
          </ul>

          <section
            aria-label={en.card.billTotals}
            className={`${card} gap-1 px-4 py-3`}
          >
            <AmountRow
              label={en.card.subtotal}
              amount={money(result.subtotal)}
            />
            {result.discount > 0 && (
              <AmountRow
                label={en.card.discount}
                amount={`−${money(result.discount)}`}
              />
            )}
            {result.service > 0 && (
              <AmountRow
                label={en.card.service}
                amount={money(result.service)}
              />
            )}
            {result.tax > 0 && (
              <AmountRow label={en.card.tax} amount={money(result.tax)} />
            )}
            <AmountRow
              label={en.card.total}
              amount={withCode(result.total)}
              strong
            />
          </section>

          <footer className="text-cap mt-auto flex flex-col items-center pt-1 pb-4 text-center font-medium">
            <p>
              {fill(en.view.footer, {
                updated: formatDay(updatedAt),
                until: formatDay(expiresAt),
              })}
            </p>
            <p>{en.view.noMoney}</p>
          </footer>
        </div>
      </main>
    </Screen>
  );
}
