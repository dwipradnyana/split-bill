import { PersonCard, SettleSection } from "@/components/bill/PersonCard";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { animalFor, displayTitle, formatBillDate, toIsoDate } from "@/lib/bill";
import { calculateBill, type Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { snapshotToBill } from "@/lib/publish/snapshot";
import type { Snapshot } from "@/lib/publish/types";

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
  const money = (n: number) => formatAmount(n, bill.currency, LOCALE);
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  const withCurrency = (n: number) => `${bill.currency} ${money(n)}`;
  const animal = (id: string) => {
    const i = bill.people.findIndex((p) => p.id === id);
    return animalFor(bill.people[i] ?? {}, Math.max(i, 0));
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-6">
      <header className="px-1">
        <p className="text-muted text-sm font-medium">{en.view.readOnly}</p>
        <h1 className="font-display mt-1 text-[28px] leading-tight font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]">
          {displayTitle(bill)}
        </h1>
        <p className="text-muted mt-1 text-sm">
          {formatBillDate(bill.date)} · {bill.currency}
        </p>
        <p className="mt-3 flex items-baseline gap-2">
          <span className="text-muted text-[13px] font-semibold">
            {en.summary.billTotal}
          </span>
          <span className="font-display text-xl font-extrabold tabular-nums">
            {bill.currency} {money(result.total)}
          </span>
        </p>
      </header>

      <ul className="flex flex-col gap-3">
        {result.people.map((p, i) => (
          <li key={p.personId}>
            <PersonCard
              person={p}
              name={name(p.personId)}
              animal={animal(p.personId)}
              itemById={itemById}
              money={withCurrency}
              expandable
              open={i === 0}
            />
          </li>
        ))}
      </ul>

      <SettleSection
        settlement={result.settlement}
        name={name}
        animal={animal}
        money={withCurrency}
        emptyText={
          result.issues.some((i) => i.type === "payerMismatch")
            ? en.view.notFinal
            : en.summary.settleEmpty
        }
      />

      <footer className="text-muted px-1 pt-2 text-center text-[13px]">
        <p>{fill(en.view.lastUpdated, { date: formatDay(updatedAt) })}</p>
        <p>{fill(en.view.availableUntil, { date: formatDay(expiresAt) })}</p>
      </footer>
    </main>
  );
}
