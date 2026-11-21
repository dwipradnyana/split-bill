"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";
import { fill, people } from "@/i18n/fill";
import {
  computeBill,
  createBill,
  displayTitle,
  duplicateBill,
  formatBillDate,
  initial,
  resumeStep,
  sortFriends,
  toIsoDate,
  type Friend,
  type StoredBill,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import { ACCENTS } from "@/lib/theme";
import {
  clearSetting,
  deleteBill,
  getSetting,
  listBills,
  listFriends,
  putBill,
  setSetting,
} from "@/lib/storage/db";
import { flushPending } from "@/lib/storage/pending";

/** Home (screen 1): new bill, saved friends, theme, recent bills (FR-36). */
export function HomeScreen() {
  const router = useRouter();
  const [bills, setBills] = useState<StoredBill[] | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [error, setError] = useState(false);
  const [menuFor, setMenuFor] = useState<StoredBill | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StoredBill | null>(null);

  const reload = useCallback(() => {
    return flushPending()
      .catch(() => undefined)
      .then(() => Promise.all([listBills(), listFriends()]))
      .then(
        ([b, f]) => {
          setBills(b);
          setFriends(sortFriends(f));
        },
        () => setError(true),
      );
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function guard(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      setError(true);
    }
  }

  const newBill = () =>
    guard(async () => {
      const currency = (await getSetting("lastCurrency")) ?? "IDR";
      const bill = createBill({
        id: newId(),
        now: Date.now(),
        date: toIsoDate(new Date()),
        currency,
      });
      await putBill(bill);
      await setSetting("currentBillId", bill.id);
      router.push("/bill/setup");
    });

  const open = (bill: StoredBill) =>
    guard(async () => {
      await setSetting("currentBillId", bill.id);
      router.push(`/bill/${resumeStep(bill)}`);
    });

  const duplicate = (bill: StoredBill) =>
    guard(async () => {
      setMenuFor(null);
      await putBill(duplicateBill(bill, newId(), Date.now()));
      await reload();
    });

  const remove = (bill: StoredBill) =>
    guard(async () => {
      setConfirmDelete(null);
      await deleteBill(bill.id);
      if ((await getSetting("currentBillId")) === bill.id)
        await clearSetting("currentBillId");
      await reload();
    });

  return (
    <main className="flex flex-1 flex-col gap-3.5 px-4 pt-5 pb-6">
      <header className="flex items-start justify-between px-1 pt-1 pb-1.5">
        <div>
          <p className="text-muted text-sm font-medium">{en.app.name}</p>
          <h1 className="font-display mt-0.5 text-[44px] leading-none font-extrabold tracking-[-0.04em]">
            {en.home.title}
          </h1>
        </div>
        <Link
          href="/theme"
          aria-label={en.home.changeTheme}
          className="bg-card grid size-12 place-items-center rounded-full"
        >
          <span className="bg-accent size-[22px] rounded-full shadow-[0_0_0_4px_var(--soft)]" />
        </Link>
      </header>

      {error && (
        <p role="alert" className="text-warn px-1 text-sm font-semibold">
          {en.errors.storage}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={newBill}
          className="bg-accent text-on-accent focus-visible:outline-fg col-span-2 flex h-44 flex-col justify-between rounded-[32px] p-[22px] text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span className="flex w-full items-start justify-between">
            <span className="rounded-full border-[1.5px] border-current px-3 py-1.5 text-[13px] font-semibold">
              {en.home.noSignUp}
            </span>
            <span className="bg-on-accent text-accent grid size-[52px] place-items-center rounded-full">
              <Icon name="upRight" strokeWidth={2.4} />
            </span>
          </span>
          <span>
            <span className="font-display block text-4xl leading-none font-extrabold tracking-[-0.03em]">
              {en.home.newBill}
            </span>
            <span className="mt-1.5 block text-sm font-medium">
              {en.home.newBillHint}
            </span>
          </span>
        </button>

        <Link
          href="/friends"
          className="bg-card flex h-29 flex-col justify-between rounded-[28px] p-[18px]"
        >
          <span className="text-muted text-[13px] font-semibold">
            {en.home.savedFriends}
          </span>
          <span className="flex items-end justify-between">
            <span className="font-display text-[40px] leading-none font-extrabold tabular-nums">
              {friends.length}
            </span>
            <span className="flex" aria-hidden="true">
              {friends.slice(0, 2).map((f, i) => (
                <span
                  key={f.id}
                  className={`bg-card2 border-card grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold ${i > 0 ? "-ml-2.5" : ""}`}
                >
                  {initial(f.name)}
                </span>
              ))}
              {friends.length > 2 && (
                <span className="bg-card2 border-card -ml-2.5 grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold">
                  +{friends.length - 2}
                </span>
              )}
            </span>
          </span>
        </Link>

        <Link
          href="/theme"
          className="bg-card flex h-29 flex-col justify-between rounded-[28px] p-[18px]"
        >
          <span className="text-muted text-[13px] font-semibold">
            {en.home.yourColor}
          </span>
          <span className="flex gap-1.5" aria-hidden="true">
            {ACCENTS.slice(0, 4).map((a) => (
              <span
                key={a.hex}
                className="size-[26px] rounded-full"
                style={{ background: a.hex }}
              />
            ))}
          </span>
        </Link>
      </div>

      <div className="flex items-baseline justify-between px-1 pt-2">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">
          {en.home.recentBills}
        </h2>
        <span className="text-muted text-[13px]">{en.home.onThisPhone}</span>
      </div>

      {bills?.length === 0 && (
        <p className="bg-card text-muted rounded-3xl p-4">{en.home.noBills}</p>
      )}

      <ul className="flex flex-col gap-2.5">
        {bills?.map((bill) => {
          const title = displayTitle(bill);
          const date = formatBillDate(bill.date)
            .split(" ")
            .slice(0, 2)
            .join(" ");
          return (
            <li
              key={bill.id}
              className="bg-card flex items-center gap-1 rounded-3xl"
            >
              <button
                type="button"
                onClick={() => open(bill)}
                className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-4 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-bold">
                      {title}
                    </span>
                    <span className="bg-card2 text-muted shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold">
                      {en.home.draftBadge}
                    </span>
                  </span>
                  <span className="text-muted mt-1 block text-[13px]">
                    {date} · {people(bill.people.length)}
                  </span>
                </span>
                <span className="font-display text-xl font-bold tabular-nums">
                  {formatAmount(computeBill(bill).total, bill.currency)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMenuFor(bill)}
                aria-label={fill(en.home.billActions, { title })}
                className="text-muted mr-1.5 grid size-11 shrink-0 place-items-center rounded-full"
              >
                <Icon name="more" />
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet
        open={menuFor !== null}
        onClose={() => setMenuFor(null)}
        title={menuFor ? displayTitle(menuFor) : ""}
      >
        {menuFor && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => open(menuFor)}
              className="bg-card h-13 rounded-full font-bold"
            >
              {en.home.open}
            </button>
            <button
              type="button"
              onClick={() => duplicate(menuFor)}
              className="bg-card h-13 rounded-full font-bold"
            >
              {en.home.duplicate}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(menuFor);
                setMenuFor(null);
              }}
              className="bg-card text-warn h-13 rounded-full font-bold"
            >
              {en.home.deleteBill}
            </button>
          </div>
        )}
      </Sheet>

      <ConfirmSheet
        open={confirmDelete !== null}
        title={en.home.deleteBill}
        message={
          confirmDelete
            ? fill(en.home.deleteConfirm, {
                title: displayTitle(confirmDelete),
              })
            : ""
        }
        confirmLabel={en.common.delete}
        onConfirm={() => confirmDelete && remove(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
      />
    </main>
  );
}
