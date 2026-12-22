"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { en } from "@/i18n/en";
import { ensureAnimals, prunePaid, type StoredBill } from "@/lib/bill";
import { getBill, getSetting, putBill } from "@/lib/storage/db";
import { clearPending, flushPending, savePending } from "@/lib/storage/pending";

interface BillContextValue {
  bill: StoredBill;
  /** Applies a change and saves it on the device right away (FR-35). */
  update: (change: (bill: StoredBill) => StoredBill) => void;
  /** The bill with every change so far, even before the next render. */
  latest: () => StoredBill | null;
  saveError: boolean;
}

const BillContext = createContext<BillContextValue | null>(null);

type State =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; bill: StoredBill };

/**
 * Loads the bill the owner has open (its id is saved on the device) and keeps
 * it in memory across the editor steps. Every change is written to
 * IndexedDB in order, so a refresh or closed tab loses nothing.
 */
export function BillProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [saveError, setSaveError] = useState(false);
  const writes = useRef<Promise<void>>(Promise.resolve());
  /** Latest bill, so updates never apply to a stale copy. */
  const latest = useRef<StoredBill | null>(null);

  useEffect(() => {
    let cancelled = false;
    flushPending()
      .catch(() => undefined)
      .then(() => getSetting("currentBillId"))
      .then((id) => (id ? getBill(id) : undefined))
      .then(
        (stored) => {
          if (cancelled) return;
          // Bills saved before animals existed get them now (FR-3b).
          const bill = stored && ensureAnimals(stored);
          if (bill && bill !== stored) putBill(bill).catch(() => undefined);
          latest.current = bill ?? null;
          setState(bill ? { status: "ready", bill } : { status: "missing" });
        },
        () => {
          if (!cancelled) setState({ status: "missing" });
        },
      );
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((change: (bill: StoredBill) => StoredBill) => {
    const prev = latest.current;
    if (!prev) return;
    // Paid marks follow the amounts: an edit that changes one un-marks it.
    const next = prunePaid({ ...change(prev), updatedAt: Date.now() });
    latest.current = next;
    setState({ status: "ready", bill: next });
    // Synchronous copy first, so a reload right now can't lose this change.
    savePending(next);
    writes.current = writes.current
      .then(() => putBill(next))
      .then(
        () => {
          clearPending(next);
          setSaveError(false);
        },
        () => setSaveError(true),
      );
  }, []);

  const getLatest = useCallback(() => latest.current, []);

  if (state.status === "loading") {
    return <p className="text-body p-6 font-medium">{en.common.loading}</p>;
  }
  if (state.status === "missing") {
    return (
      <MessageScreen pose="think" title={en.editor.noBill}>
        <PrimaryAction href="/">{en.editor.goHome}</PrimaryAction>
      </MessageScreen>
    );
  }
  return (
    <BillContext
      value={{ bill: state.bill, update, latest: getLatest, saveError }}
    >
      {saveError && (
        <p
          role="alert"
          className="bg-bad-bg text-bad-fg text-detail px-4 py-2 font-semibold"
        >
          {en.errors.storage}
        </p>
      )}
      {children}
    </BillContext>
  );
}

export function useBill(): BillContextValue {
  const ctx = use(BillContext);
  if (!ctx) throw new Error("useBill must be used inside <BillProvider>");
  return ctx;
}
