"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BillToucan } from "@/components/mascot/BillToucan";
import { ReviewSheet } from "@/components/scan/ReviewSheet";
import { ScanPrivacySheet } from "@/components/scan/ScanPrivacySheet";
import { ScanScreen } from "@/components/scan/ScanScreen";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { BackLink, HeaderPill } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { createBill, toIsoDate, type StoredBill } from "@/lib/bill";
import { newId } from "@/lib/id";
import { scanReceipt, type ScanFailure } from "@/lib/scan/client";
import type { ScanDraft } from "@/lib/scan/draft";
import { prepareImage } from "@/lib/scan/image";
import { billFromDraft } from "@/lib/scan/review";
import { getSetting, putBill, setSetting } from "@/lib/storage/db";

type Phase =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "reading" }
  | { kind: "failed"; error: ScanFailure }
  | { kind: "review"; draft: ScanDraft };

const INPUT_ID = "scan-photo";

/**
 * Start (FR-41): scan the receipt or type it in. A scan goes photo →
 * "Reading the receipt…" → review sheet → Setup, or to an error with a way
 * to retry or type it in (FR-44 – FR-51).
 */
export function StartScreen() {
  const router = useRouter();
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [privacy, setPrivacy] = useState(false);
  const [lastCurrency, setLastCurrency] = useState("IDR");
  const inputRef = useRef<HTMLInputElement>(null);
  const photo = useRef<Blob | null>(null);
  const run = useRef<{ id: number; controller: AbortController } | null>(null);

  /** True while a bill is being saved, so a double tap makes only one. */
  const saving = useRef(false);

  // Leaving the screen mid-scan stops the upload; its answer is not needed.
  useEffect(() => () => run.current?.controller.abort(), []);

  useEffect(() => {
    getSetting("lastCurrency").then(
      (c) => c && setLastCurrency(c),
      () => undefined,
    );
  }, []);

  async function save(bill: StoredBill) {
    try {
      await putBill(bill);
      await setSetting("currentBillId", bill.id);
      router.push("/bill/setup");
    } catch {
      saving.current = false;
      setPhase({ kind: "idle" });
      setError(true);
    }
  }

  async function typeItIn() {
    if (saving.current) return;
    saving.current = true;
    const currency =
      (await getSetting("lastCurrency").catch(() => null)) ?? "IDR";
    await save(
      createBill({
        id: newId(),
        now: Date.now(),
        date: toIsoDate(new Date()),
        currency,
      }),
    );
  }

  /** Starts a scan; a newer start or Cancel makes older results be ignored. */
  function begin(): { id: number; controller: AbortController } {
    run.current?.controller.abort();
    const current = {
      id: (run.current?.id ?? 0) + 1,
      controller: new AbortController(),
    };
    run.current = current;
    return current;
  }

  const isCurrent = (r: { id: number }) => run.current?.id === r.id;

  async function send(image: Blob, r = begin()) {
    setPhase({ kind: "reading" });
    const outcome = await scanReceipt(image, lastCurrency, r.controller.signal);
    if (!isCurrent(r) || r.controller.signal.aborted) return;
    run.current = null;
    if (outcome.ok) setPhase({ kind: "review", draft: outcome.draft });
    else if (outcome.error !== "cancelled")
      setPhase({ kind: "failed", error: outcome.error });
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    const r = begin();
    setError(false);
    setPhase({ kind: "preparing" });
    let image: Blob;
    try {
      image = await prepareImage(file);
    } catch {
      if (isCurrent(r)) setPhase({ kind: "failed", error: "unreadable" });
      return;
    }
    if (!isCurrent(r)) return;
    photo.current = image;
    await send(image, r);
  }

  function cancel() {
    run.current?.controller.abort();
    run.current = null;
    setPhase({ kind: "idle" });
  }

  function retry() {
    if (phase.kind !== "failed") return;
    if (
      (phase.error === "offline" ||
        phase.error === "busy" ||
        phase.error === "down") &&
      photo.current
    ) {
      void send(photo.current);
    } else {
      inputRef.current?.click();
    }
  }

  async function continueWith(draft: ScanDraft) {
    if (saving.current) return;
    saving.current = true;
    const bill = billFromDraft(draft, {
      id: newId(),
      now: Date.now(),
      today: toIsoDate(new Date()),
      newId,
    });
    try {
      await setSetting("lastCurrency", bill.currency);
    } catch {
      // Not worth stopping for; the bill itself is what matters.
    }
    await save(bill);
  }

  // One hidden file input for the camera and the gallery (FR-41). No
  // `capture` attribute: on iPhone and Android it would open the camera only,
  // while without it the phone offers "take photo" and "photo library".
  const fileInput = (
    <input
      ref={inputRef}
      id={INPUT_ID}
      type="file"
      accept="image/*"
      aria-label={en.start.scanTitle}
      {...(phase.kind === "idle" ? {} : { tabIndex: -1, "aria-hidden": true })}
      className="peer sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        void onPhoto(file);
      }}
    />
  );

  if (phase.kind === "review") {
    return (
      <>
        {fileInput}
        <ReviewSheet
          draft={phase.draft}
          lastCurrency={lastCurrency}
          onDiscard={() => setPhase({ kind: "idle" })}
          onContinue={(d) => void continueWith(d)}
        />
      </>
    );
  }

  if (phase.kind !== "idle") {
    return (
      <>
        {fileInput}
        <ScanScreen
          state={phase}
          onClose={cancel}
          onRetry={retry}
          onTypeIn={() => void typeItIn()}
        />
      </>
    );
  }

  return (
    <Screen color="start">
      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-[18px] pb-6">
        <header className="flex items-center justify-between">
          <BackLink href="/" label={en.common.backHome} />
          <HeaderPill>{en.start.pill}</HeaderPill>
          <span className="w-12" aria-hidden="true" />
        </header>

        <h1 className="font-display mx-1 mt-1.5 text-[36px] leading-[1.05] font-bold">
          {en.start.titleTop}
          <br />
          {en.start.titleBottom}
        </h1>

        {error && (
          <p
            role="alert"
            className="bg-bad-bg text-bad-fg rounded-2xl px-4 py-3 text-sm font-bold"
          >
            {en.errors.storage}
          </p>
        )}

        <div className="mt-12 flex flex-col">
          {fileInput}
          <label
            htmlFor={INPUT_ID}
            className="peer-focus-visible:outline-fg relative flex cursor-pointer flex-col gap-2 rounded-[32px] bg-[#FFB020] px-5 pt-[22px] pb-5 text-left text-[#1C1530] shadow-[0_7px_0_rgba(28,21,48,0.22)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
          >
            <span className="absolute -top-[66px] right-1.5">
              <BillToucan pose="receipt" size={140} />
            </span>
            <span className="self-start rounded-full bg-[rgba(28,21,48,0.12)] px-2.5 py-1 text-xs font-extrabold tracking-[0.08em]">
              {en.start.scanBadge}
            </span>
            <span className="font-display flex items-center gap-2.5 text-[28px] font-bold">
              <Icon name="camera" size={28} />
              {en.start.scanTitle}
            </span>
            <span className="text-sm leading-[1.45] font-bold">
              {en.start.scanBody}
            </span>
          </label>
          <p className="text-sub mx-2 mt-2.5 text-[13px] leading-snug font-bold">
            {en.start.scanPrivacy}{" "}
            <button
              type="button"
              onClick={() => setPrivacy(true)}
              className="text-fg min-h-11 font-extrabold underline underline-offset-2"
            >
              {en.start.scanHow}
            </button>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void typeItIn()}
          className="bg-card text-card-fg shadow-chunk flex items-center gap-3 rounded-[28px] py-[18px] pr-4 pl-5 text-left"
        >
          <span className="bg-field grid size-[52px] shrink-0 place-items-center rounded-full">
            <Icon name="pencil" size={24} />
          </span>
          <span className="flex-1">
            <span className="font-display block text-[22px] font-semibold">
              {en.start.typeTitle}
            </span>
            <span className="text-card-sub text-sm font-bold">
              {en.start.typeBody}
            </span>
          </span>
          <Icon name="chevronRight" strokeWidth={2.6} />
        </button>

        <p className="text-sub mx-2 mt-auto text-center text-[13px] font-bold">
          {en.start.footer}
        </p>

        <ScanPrivacySheet open={privacy} onClose={() => setPrivacy(false)} />
      </main>
    </Screen>
  );
}
