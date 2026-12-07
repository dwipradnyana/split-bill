import { PersonCard, SettleSection } from "@/components/bill/PersonCard";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";
import { fill, people } from "@/i18n/fill";
import { animalFor, displayTitle, formatBillDate, toIsoDate } from "@/lib/bill";
import { calculateBill, type Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { snapshotToBill } from "@/lib/publish/snapshot";
import type { Snapshot } from "@/lib/publish/types";
import { amountText } from "@/lib/share/copy";
import { CopyButton } from "./CopyButton";
import { PayToSection } from "./PayToSection";

const LOCALE = "en-US";

/** "22 Nov 2026" for an epoch-ms time, in UTC so every viewer sees the same day. */
function formatDay(ms: number): string {
  const d = new Date(ms);
  return formatBillDate(
    toIsoDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())),
  );
}

/**
 * Read-only bill page content (FR-27, FR-28): same figures as the image, with
 * each person's section expandable. No editing controls, no scripts needed.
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
  const money = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency, LOCALE)}`;
  const index = (id: string) => bill.people.findIndex((p) => p.id === id);
  const name = (id: string) => bill.people[index(id)]?.name ?? "?";
  const animal = (id: string) =>
    animalFor(bill.people[index(id)] ?? {}, Math.max(index(id), 0));
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  // Same rule as the owner's Summary: not final while payments or the
  // receipt total don't match.
  const receiptOff = result.issues.some((i) => i.type === "receiptMismatch");
  const held =
    receiptOff || result.issues.some((i) => i.type === "payerMismatch");
  const total = (label: string, value: number, strong = false) =>
    value === 0 && !strong ? null : (
      <div
        className={`flex justify-between gap-3 ${strong ? "font-extrabold" : ""}`}
      >
        <span>{label}</span>
        <span>{money(value)}</span>
      </div>
    );

  return (
    <Screen color="view">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-[18px] pb-6">
        <div className="flex items-center justify-between">
          <span className="bg-glass inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-extrabold">
            {en.view.viewOnly}
          </span>
          <span className="font-display text-lg font-bold">
            {en.home.wordmark}
          </span>
        </div>

        <header className="flex items-center justify-between gap-1">
          <div className="min-w-0 pl-1">
            <p className="text-sub text-[13px] font-bold">
              {fill(en.view.meta, {
                date: formatBillDate(bill.date),
                n: people(bill.people.length),
              })}
            </p>
            <h1 className="font-display mt-0.5 mb-1 text-[30px] leading-[1.05] font-bold [overflow-wrap:anywhere]">
              {displayTitle(bill)}
            </h1>
            <p className="font-display text-[26px] font-bold">
              {money(result.total)}
            </p>
          </div>
          <BillToucan pose="wave" size={120} />
        </header>

        {receiptOff && (
          <p className="bg-warn-bg text-warn-fg rounded-[20px] px-3.5 py-3 text-sm leading-[1.4] font-extrabold">
            {en.view.receiptOff}
          </p>
        )}

        <p className="mx-1 text-sm font-extrabold">{en.view.findYourName}</p>

        <ul className="flex flex-col gap-3">
          {result.people.map((p) => (
            <li key={p.personId}>
              <PersonCard
                person={p}
                name={name(p.personId)}
                animal={animal(p.personId)}
                itemById={itemById}
                money={money}
                expandable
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
          emptyText={held ? en.view.notFinal : en.summary.settleEmpty}
          paid={snapshot.paid}
          rowAction={(t, _paid, i) => (
            <CopyButton
              text={amountText(t.amount, bill.currency)}
              label={fill(en.view.copyAmount, {
                from: name(t.from),
                to: name(t.to),
              })}
              targetId={`settle-amount-${i}`}
            />
          )}
        >
          <div className="border-line mt-1.5 flex flex-col gap-1 border-t-2 border-dashed pt-2 text-sm font-bold">
            {total(en.card.subtotal, result.subtotal)}
            {result.discount > 0 && (
              <div className="flex justify-between gap-3">
                <span>{en.card.discount}</span>
                <span>−{money(result.discount)}</span>
              </div>
            )}
            {total(en.card.service, result.service)}
            {total(en.card.tax, result.tax)}
            {total(en.view.grandTotal, result.total, true)}
          </div>
        </SettleSection>

        {snapshot.payTo && (
          <PayToSection payTo={snapshot.payTo} name={name} animal={animal} />
        )}

        <footer className="text-sub mt-auto flex flex-col items-center gap-1 pt-2 text-center text-xs font-bold">
          <p>
            {fill(en.view.footerDates, {
              updated: formatDay(updatedAt),
              until: formatDay(expiresAt),
            })}
          </p>
          <p>{en.view.noMoney}</p>
        </footer>
      </main>
    </Screen>
  );
}
