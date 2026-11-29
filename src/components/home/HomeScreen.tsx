"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BillToucan } from "@/components/mascot/BillToucan";
import { CritterStack } from "@/components/mascot/CritterStack";
import { publishErrorText } from "@/components/share/publishErrors";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  animalFor,
  computeBill,
  displayTitle,
  duplicateBill,
  ensureAnimals,
  formatBillDate,
  isBlankBill,
  resumeStep,
  type StoredBill,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import { expiresSoon, updateOnServer } from "@/lib/publish/client";
import { toSnapshot } from "@/lib/publish/snapshot";
import {
  clearSetting,
  deleteBill,
  getSetting,
  listBills,
  putBill,
  setSetting,
} from "@/lib/storage/db";
import { flushPending } from "@/lib/storage/pending";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes bills that were opened but never filled in, so they don't pile
 * up as empty drafts, and returns the rest. A failed delete just keeps it.
 */
async function dropBlankBills(bills: StoredBill[]): Promise<StoredBill[]> {
  const blank = bills.filter(isBlankBill);
  if (blank.length === 0) return bills;
  const current = await getSetting("currentBillId").catch(() => null);
  await Promise.all(
    blank.map(async (b) => {
      await deleteBill(b.id).catch(() => undefined);
      if (b.id === current)
        await clearSetting("currentBillId").catch(() => undefined);
    }),
  );
  return bills.filter((b) => !isBlankBill(b));
}

/** Home (screen 1): start a bill, saved friends, recent bills (FR-36). */
export function HomeScreen() {
  const router = useRouter();
  const [bills, setBills] = useState<StoredBill[] | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<StoredBill | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StoredBill | null>(null);
  const [extending, setExtending] = useState<string | null>(null);
  // Read after load (not during render): the warning is in days, not seconds.
  const [now, setNow] = useState<number | null>(null);

  const reload = useCallback(() => {
    return flushPending()
      .catch(() => undefined)
      .then(() => listBills())
      .then(dropBlankBills)
      .then(
        (b) => {
          setNow(Date.now());
          setBills(b.map(ensureAnimals));
        },
        () => setError(true),
      );
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    // The theme picker is gone (design V3); drop its old saved choice.
    try {
      localStorage.removeItem("splitbill:theme");
    } catch {
      // Storage blocked: nothing to clean up.
    }
  }, []);

  async function guard(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      setError(true);
    }
  }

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

  /** One-tap extend from Home; it counts as an update (FR-31a). */
  const extend = (bill: StoredBill) =>
    guard(async () => {
      if (!bill.published) return;
      setExtending(bill.id);
      setNotice(null);
      const r = await updateOnServer(bill.published, toSnapshot(bill)).finally(
        () => setExtending(null),
      );
      if (!r.ok) {
        setNotice(publishErrorText[r.error]);
        // Already gone on the server: forget the link, the copy stays (FR-31b).
        if (r.error === "gone") {
          await putBill({ ...bill, published: undefined });
          await reload();
        }
        return;
      }
      await putBill({ ...bill, published: r.value });
      setNotice(en.home.extended);
      await reload();
    });

  const expiring =
    now === null
      ? []
      : (bills ?? []).filter(
          (b) => b.published && expiresSoon(b.published, now),
        );

  return (
    <Screen color="home">
      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-[18px] pb-6">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="bg-cream grid size-11 place-items-center overflow-hidden rounded-full">
              <BillToucan pose="calm" size={44} />
            </span>
            <span className="font-display text-[22px] font-bold">
              {en.home.wordmark}
            </span>
          </span>
          <Link
            href="/friends"
            aria-label={en.home.savedFriends}
            className="bg-glass grid size-12 place-items-center rounded-full"
          >
            <Icon name="friends" />
          </Link>
        </header>

        <h1 className="font-display mt-1 text-center text-[38px] leading-[1.05] font-bold">
          {en.home.titleTop}
          <br />
          {en.home.titleBottom}
        </h1>

        {error && (
          <p
            role="alert"
            className="bg-bad-bg text-bad-fg rounded-2xl px-4 py-3 text-sm font-bold"
          >
            {en.errors.storage}
          </p>
        )}

        <Link
          href="/new"
          className="relative mt-[26px] flex h-[170px] flex-col justify-end gap-1.5 rounded-[32px] bg-[#FFB020] p-5 text-[#1C1530] shadow-[0_7px_0_rgba(28,21,48,0.22)]"
        >
          <span className="absolute -top-[50px] right-0.5">
            <BillToucan pose="wave" size={164} />
          </span>
          <span className="self-start rounded-full bg-[rgba(28,21,48,0.12)] px-2.5 py-1 text-xs font-extrabold tracking-[0.1em]">
            {en.home.newBillBadge}
          </span>
          <span className="font-display text-[30px] leading-[1.05] font-bold">
            {en.home.newBillTop}
            <br />
            {en.home.newBillBottom}
          </span>
          <span className="text-sm font-bold">{en.home.newBillHint}</span>
        </Link>

        <h2 className="font-display mx-1 mt-2 text-xl font-semibold">
          {en.home.recentBills}
        </h2>

        {notice && (
          <p
            role="status"
            className="bg-card text-card-fg rounded-2xl px-4 py-3 text-sm font-bold"
          >
            {notice}
          </p>
        )}

        {bills?.length === 0 && (
          <p className="bg-card text-card-sub shadow-chunk rounded-3xl p-4 font-bold">
            {en.home.noBills}
          </p>
        )}

        <ul className="flex flex-col gap-2.5">
          {bills?.map((bill) => {
            const title = displayTitle(bill);
            const date = formatBillDate(bill.date)
              .split(" ")
              .slice(0, 2)
              .join(" ");
            const amount = `${bill.currency} ${formatAmount(computeBill(bill).total, bill.currency)}`;
            return (
              <li
                key={bill.id}
                className="bg-card text-card-fg shadow-chunk flex items-center gap-3 rounded-3xl py-3 pr-1.5 pl-3.5"
              >
                <button
                  type="button"
                  onClick={() => open(bill)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  {bill.people.length > 0 && (
                    <CritterStack
                      kinds={bill.people.map((p, i) => animalFor(p, i))}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="font-display block truncate text-[17px] font-semibold">
                      {title}
                    </span>
                    <span className="text-card-sub flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                      {fill(en.home.billMeta, { date, amount })}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          bill.published
                            ? "bg-[#CDEFD9] text-[#0B5A33]"
                            : "bg-[#EDE6D8] text-[#4A4260]"
                        }`}
                      >
                        {bill.published
                          ? en.home.sharedBadge
                          : en.home.draftBadge}
                      </span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuFor(bill)}
                  aria-label={fill(en.home.billActions, { title })}
                  className="grid size-11 shrink-0 place-items-center rounded-full"
                >
                  <Icon name="more" />
                </button>
              </li>
            );
          })}
          {expiring.map((bill) => {
            const days = Math.floor(
              (bill.published!.expiresAt - (now ?? 0)) / DAY_MS,
            );
            return (
              <li
                key={`expiring-${bill.id}`}
                className="flex items-center gap-2.5 rounded-3xl bg-[#C2337A] py-2.5 pr-3.5 pl-1.5 text-white shadow-[0_5px_0_rgba(28,21,48,0.18)]"
              >
                <BillToucan pose="sleep" size={64} />
                <span className="min-w-0 flex-1">
                  <span className="font-display block text-base font-semibold">
                    {fill(en.home.expiringTitle, { title: displayTitle(bill) })}
                  </span>
                  <span className="text-[13px] font-bold">
                    {days >= 1
                      ? fill(en.home.expiringIn, { n: days })
                      : en.home.expiringTomorrow}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => extend(bill)}
                  disabled={extending === bill.id}
                  className="font-display h-11 shrink-0 rounded-full bg-white px-4 text-[15px] font-semibold text-[#1C1530] disabled:opacity-60"
                >
                  {en.home.extend}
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
                className="bg-field text-card-fg h-12 rounded-full font-bold"
              >
                {en.home.open}
              </button>
              <button
                type="button"
                onClick={() => duplicate(menuFor)}
                className="bg-field text-card-fg h-12 rounded-full font-bold"
              >
                {en.home.duplicate}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(menuFor);
                  setMenuFor(null);
                }}
                className="bg-field text-bad-fg h-12 rounded-full font-bold"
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
                }) + (confirmDelete.published ? en.home.deletePublished : "")
              : ""
          }
          confirmLabel={en.common.delete}
          onConfirm={() => confirmDelete && remove(confirmDelete)}
          onClose={() => setConfirmDelete(null)}
        />
      </main>
    </Screen>
  );
}
