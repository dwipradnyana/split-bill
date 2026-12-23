"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBill, toIsoDate, type StoredBill } from "@/lib/bill";
import { newId } from "@/lib/id";
import { scanReceipt, type ScanFailure } from "@/lib/scan/client";
import type { ScanDraft } from "@/lib/scan/draft";
import { prepareImage } from "@/lib/scan/image";
import { billFromDraft } from "@/lib/scan/review";
import { getSetting, putBill, setSetting } from "@/lib/storage/db";
import { reportBillStarted } from "@/lib/usage/client";

export type ScanPhase =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "reading" }
  | { kind: "failed"; error: ScanFailure }
  | { kind: "review"; draft: ScanDraft };

/**
 * Starting a bill (FR-41): scan the receipt or type it in. A scan goes photo
 * → "Reading the receipt…" → review → Setup, or to an error with a way to
 * retry or type it in (FR-44 – FR-51).
 */
export function useNewBill() {
  const router = useRouter();
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<ScanPhase>({ kind: "idle" });
  const [lastCurrency, setLastCurrency] = useState("IDR");
  const inputRef = useRef<HTMLInputElement>(null);
  const photo = useRef<Blob | null>(null);
  const run = useRef<{ id: number; controller: AbortController } | null>(null);

  /** True while a bill is being saved, so a double tap makes only one. */
  const saving = useRef(false);

  // Leaving Home mid-scan stops the upload; its answer is not needed. Home
  // stays in memory, so coming back has to find it ready to start again.
  useEffect(() => {
    saving.current = false;
    return () => {
      run.current?.controller.abort();
      run.current = null;
      setPhase({ kind: "idle" });
    };
  }, []);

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
      reportBillStarted();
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

  const isCurrent = (r: { controller: AbortController }) =>
    run.current?.controller === r.controller;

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

  return {
    phase,
    /** Saving on this phone failed. */
    error,
    lastCurrency,
    inputRef,
    onPhoto,
    typeItIn,
    cancel,
    retry,
    continueWith,
  };
}
