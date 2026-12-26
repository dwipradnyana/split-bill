"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BillToucan } from "@/components/mascot/BillToucan";
import { CritterStack } from "@/components/mascot/CritterStack";
import { ReviewSheet } from "@/components/scan/ReviewSheet";
import { ScanPrivacySheet } from "@/components/scan/ScanPrivacySheet";
import { ScanScreen } from "@/components/scan/ScanScreen";
import { useNewBill } from "@/components/scan/useNewBill";
import { publishErrorText } from "@/components/share/publishErrors";
import { Icon } from "@/components/ui/Icon";
import { BillNote, Empty, ScreenNote } from "@/components/ui/Parts";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import {
  card,
  detailText,
  glassIcon,
  smallSolid,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill, people as peopleText } from "@/i18n/fill";
import {
  computeBill,
  displayTitle,
  duplicateBill,
  ensureAnimals,
  formatBillDate,
  formatDay,
  isBlankBill,
  lookFor,
  paidCount,
  resumeStep,
  type StoredBill,
} from "@/lib/bill";
import type { BillResult } from "@/lib/calc";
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
const INPUT_ID = "scan-photo";

/**
 * Deletes bills that were opened but never filled in, so they don't pile
 * up as empty drafts, and returns the rest. A failed delete just keeps it.
 * One made after `since` is the bill being started right now: never touch it.
 */
async function dropBlankBills(
  bills: StoredBill[],
  since: number,
): Promise<StoredBill[]> {
  const blank = bills.filter(isBlankBill);
  if (blank.length === 0) return bills;
  const current = await getSetting("currentBillId").catch(() => null);
  await Promise.all(
    blank
      .filter((b) => b.updatedAt < since)
      .map(async (b) => {
        await deleteBill(b.id).catch(() => undefined);
        if (b.id === current)
          await clearSetting("currentBillId").catch(() => undefined);
      }),
  );
  return bills.filter((b) => !isBlankBill(b));
}

/** How far along a bill is, in a word or two (FR-36). */
function statusText(bill: StoredBill, result: BillResult): string {
  if (resumeStep(bill) !== "summary") return en.home.statusDraft;
  const off = result.issues.some(
    (i) => i.type === "payerMismatch" || i.type === "receiptMismatch",
  );
  if (off) return en.home.statusNotFinal;
  const total = result.settlement.length;
  if (total === 0) return en.home.statusSquare;
  const paid = paidCount(bill.paid, result.settlement);
  return paid === total
    ? en.home.statusAllPaid
    : fill(en.home.statusPaid, { paid, total });
}

/** Home: start a bill by scanning or typing, then recent bills (FR-36, FR-41). */
export function HomeScreen() {
  const {
    phase,
    error,
    lastCurrency,
    inputRef,
    onPhoto,
    typeItIn,
    cancel,
    retry,
    continueWith,
  } = useNewBill();
  const idle = phase.kind === "idle";

  // One hidden file input for the camera and the gallery (FR-41). No
  // `capture` attribute: on iPhone and Android it would open the camera only,
  // while without it the phone offers "take photo" and "photo library".
  const fileInput = (
    <input
      ref={inputRef}
      id={INPUT_ID}
      type="file"
      accept="image/*"
      aria-label={en.home.scan}
      {...(idle ? {} : { tabIndex: -1, "aria-hidden": true })}
      className="peer sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        void onPhoto(file);
      }}
    />
  );

  if (phase.kind === "idle")
    return (
      <Home
        fileInput={fileInput}
        startError={error}
        onTypeIn={() => void typeItIn()}
      />
    );
  return (
    <>
      {fileInput}
      {phase.kind === "review" ? (
        <ReviewSheet
          draft={phase.draft}
          lastCurrency={lastCurrency}
          onDiscard={cancel}
          onContinue={(d) => void continueWith(d)}
        />
      ) : (
        <ScanScreen
          state={phase}
          onClose={cancel}
          onRetry={retry}
          onTypeIn={() => void typeItIn()}
        />
      )}
    </>
  );
}

function Home({
  fileInput,
  startError,
  onTypeIn,
}: {
  fileInput: ReactNode;
  /** The new bill could not be saved on this phone. */
  startError: boolean;
  onTypeIn: () => void;
}) {
  const router = useRouter();
  const [bills, setBills] = useState<StoredBill[] | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<StoredBill | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StoredBill | null>(null);
  const [extending, setExtending] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState(false);
  // Read after load (not during render): the warning is in days, not seconds.
  const [now, setNow] = useState<number | null>(null);

  const reload = useCallback(() => {
    const since = Date.now();
    return flushPending()
      .catch(() => undefined)
      .then(() => listBills())
      .then((b) => dropBlankBills(b, since))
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

  async function guard(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      setError(true);
    }
  }

  const open = (bill: StoredBill) =>
    guard(async () => {
      setMenuFor(null);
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
  const startButton =
    "font-display text-body flex h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full px-2 font-semibold whitespace-nowrap";
  const menuRow =
    "bg-field text-body rounded-inner flex h-[52px] items-center justify-between px-4 font-semibold";

  return (
    <Screen color="home">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="bg-cream grid size-10 place-items-center overflow-hidden rounded-full">
              <BillToucan pose="calm" size={40} />
            </span>
            <span className="font-display text-head font-semibold">
              {en.home.wordmark}
            </span>
          </span>
          <Link
            href="/friends"
            aria-label={en.home.savedFriends}
            className={glassIcon}
          >
            <Icon name="friends" size={20} strokeWidth={2.4} />
          </Link>
        </header>

        {(error || startError) && (
          <ScreenNote kind="bad" role="alert">
            {en.errors.storage}
          </ScreenNote>
        )}

        <section className="flex flex-col gap-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-hero font-semibold">
                {en.home.titleTop}
                <br />
                {en.home.titleBottom}
              </h1>
              <p className="text-detail font-medium">{en.home.startNew}</p>
            </div>
            <BillToucan pose="wave" size={112} className="shrink-0" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="relative flex flex-col">
              {fileInput}
              <label
                htmlFor={INPUT_ID}
                className={`${startButton} bg-btn-bg text-btn-fg shadow-card peer-focus-visible:outline-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}
              >
                <Icon name="camera" size={20} />
                {en.home.scan}
              </label>
            </div>
            <button
              type="button"
              onClick={onTypeIn}
              className={`${startButton} bg-glass border-2 border-white/60`}
            >
              <Icon name="pencil" size={20} />
              {en.home.type}
            </button>
          </div>
          <p className="text-sub text-cap font-medium">
            {en.home.scanPrivacy}{" "}
            <button
              type="button"
              onClick={() => setPrivacy(true)}
              // Taller than its line for a finger, without moving the text.
              className="-my-3.5 min-h-11 font-bold underline underline-offset-2"
            >
              {en.home.scanHow}
            </button>
          </p>
        </section>

        <div className="workspace">
          {expiring.map((bill) => {
            const title = displayTitle(bill);
            const days = Math.floor(
              (bill.published!.expiresAt - (now ?? 0)) / DAY_MS,
            );
            return (
              <BillNote
                key={bill.id}
                action={
                  <button
                    type="button"
                    aria-label={fill(en.home.extendNamed, { title })}
                    onClick={() => extend(bill)}
                    disabled={extending === bill.id}
                    className={smallSolid}
                  >
                    {en.home.extend}
                  </button>
                }
              >
                {fill(
                  days < 1
                    ? en.home.expiringTomorrow
                    : days === 1
                      ? en.home.expiringOne
                      : en.home.expiringIn,
                  { title, n: days },
                )}
              </BillNote>
            );
          })}
          {notice && <ScreenNote kind="ok">{notice}</ScreenNote>}

          <h2 className="font-display text-head mt-2 pl-1 font-semibold">
            {en.home.recentBills}
          </h2>

          {bills?.length === 0 && (
            <Empty title={en.home.noBills} body={en.home.noBillsHint} />
          )}

          {bills && bills.length > 0 && (
            <ul className={`${card} px-4 py-1`}>
              {bills.map((bill) => {
                const title = displayTitle(bill);
                const result = computeBill(bill);
                const date = formatBillDate(bill.date)
                  .split(" ")
                  .slice(0, 2)
                  .join(" ");
                return (
                  <li key={bill.id} className="flex min-h-16 items-center">
                    <button
                      type="button"
                      onClick={() => open(bill)}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="flex w-[62px] shrink-0">
                        <CritterStack looks={bill.people.map(lookFor)} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-body truncate font-bold">
                          {title}
                        </span>{" "}
                        <span className={`${detailText} truncate`}>
                          {fill(en.home.billMeta, {
                            date,
                            n: peopleText(bill.people.length),
                          })}
                        </span>
                      </span>{" "}
                      <span className="flex shrink-0 flex-col items-end">
                        <span className="font-display text-body font-semibold">
                          {bill.currency}{" "}
                          {formatAmount(result.total, bill.currency)}
                        </span>{" "}
                        <span
                          className={`${detailText} flex items-center gap-1`}
                        >
                          {bill.published && (
                            <>
                              <Icon name="link" size={14} strokeWidth={2.4} />
                              <span className="sr-only">
                                {en.home.shared}
                              </span>{" "}
                            </>
                          )}
                          {statusText(bill, result)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMenuFor(bill)}
                      aria-label={fill(en.home.billActions, { title })}
                      className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full"
                    >
                      <Icon name="more" size={20} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <ScanPrivacySheet open={privacy} onClose={() => setPrivacy(false)} />

          {menuFor && (
            <Sheet
              open
              onClose={() => setMenuFor(null)}
              title={displayTitle(menuFor)}
            >
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => open(menuFor)}
                  className={menuRow}
                >
                  {en.home.open}
                  <Icon name="chevronRight" size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => duplicate(menuFor)}
                  className={menuRow}
                >
                  {en.home.duplicate}
                  <Icon name="copy" size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(menuFor);
                    setMenuFor(null);
                  }}
                  className={`${menuRow} text-bad-fg`}
                >
                  {en.home.deleteBill}
                </button>
              </div>
            </Sheet>
          )}

          {confirmDelete && (
            <ConfirmSheet
              open
              title={fill(en.home.deleteTitle, {
                title: displayTitle(confirmDelete),
              })}
              message={
                confirmDelete.published
                  ? fill(en.home.deletePublished, {
                      date: formatDay(confirmDelete.published.expiresAt),
                    })
                  : en.home.deleteBody
              }
              picture={
                <BillToucan pose="think" size={72} className="shrink-0" />
              }
              keepLabel={en.home.keep}
              confirmLabel={en.common.delete}
              onConfirm={() => remove(confirmDelete)}
              onClose={() => setConfirmDelete(null)}
            />
          )}
        </div>
      </main>
    </Screen>
  );
}
