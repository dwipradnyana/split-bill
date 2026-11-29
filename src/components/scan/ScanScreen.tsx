"use client";

import { BillToucan } from "@/components/mascot/BillToucan";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { HeaderPill } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import type { ScanFailure } from "@/lib/scan/client";

const POSES = {
  unreadable: "think",
  nothing: "think",
  offline: "calm",
  busy: "calm",
  limit: "sleep",
  down: "calm",
} as const;

const outline =
  "font-display border-fg text-fg flex h-14 w-full items-center justify-center rounded-full border-2 text-lg font-semibold";

/**
 * The scan in progress (FR-44) or why it failed (FR-51). Nothing has been
 * added to any bill in either state.
 */
export function ScanScreen({
  state,
  onClose,
  onRetry,
  onTypeIn,
}: {
  state:
    { kind: "preparing" | "reading" } | { kind: "failed"; error: ScanFailure };
  onClose: () => void;
  onRetry: () => void;
  onTypeIn: () => void;
}) {
  return (
    <Screen color="scan">
      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-[18px] pb-6">
        <header className="flex items-center justify-between">
          <span className="w-12" aria-hidden="true" />
          <HeaderPill>{en.scan.pill}</HeaderPill>
          <button
            type="button"
            onClick={onClose}
            aria-label={en.scan.close}
            className="bg-glass grid size-12 place-items-center rounded-full"
          >
            <Icon name="close" size={20} strokeWidth={2.6} />
          </button>
        </header>

        {state.kind === "failed" ? (
          <Failed error={state.error} onRetry={onRetry} onTypeIn={onTypeIn} />
        ) : (
          <>
            <ReceiptSketch />
            <div className="mt-2 flex items-center gap-1">
              <BillToucan pose="receipt" size={110} />
              <div role="status">
                <h1 className="font-display text-[28px] leading-[1.05] font-bold">
                  {state.kind === "preparing"
                    ? en.scan.preparing
                    : en.scan.reading}
                </h1>
                <p className="text-sub mt-1.5 text-sm font-bold">
                  {en.scan.readingHint}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className={`${outline} mt-auto`}
            >
              {en.scan.cancel}
            </button>
          </>
        )}
      </main>
    </Screen>
  );
}

/** A tilted paper receipt with a scan line moving over it (decoration). */
function ReceiptSketch() {
  const line = "flex justify-between";
  return (
    <div
      aria-hidden="true"
      className="bg-card text-card-fg relative mt-4 h-[300px] w-[220px] -rotate-2 self-center overflow-hidden rounded-[22px] shadow-[0_8px_0_rgba(28,21,48,0.2)]"
    >
      <div className="flex flex-col gap-2 px-5 py-6 text-xs font-bold">
        <div className="font-display text-card-sub text-center text-base">
          RECEIPT
        </div>
        <div className="bg-line h-0.5" />
        {[60, 45, 52, 38].map((w, i) => (
          <div key={i} className={line}>
            <span
              className="bg-card-sub h-2 rounded-full"
              style={{ width: `${w}%` }}
            />
            <span className="bg-card-sub h-2 w-10 rounded-full" />
          </div>
        ))}
        <div className="bg-line h-0.5" />
        <div className={line}>
          <span className="bg-card-sub h-2 w-1/3 rounded-full" />
          <span className="bg-card-sub h-2 w-12 rounded-full" />
        </div>
        <div className={line}>
          <span className="bg-card-fg h-2.5 w-1/4 rounded-full" />
          <span className="bg-card-fg h-2.5 w-14 rounded-full" />
        </div>
      </div>
      <div className="bg-accent absolute inset-x-0 top-[45%] h-1.5 shadow-[0_0_18px_6px_rgba(10,140,163,0.55)] motion-safe:animate-[scanline_2.4s_ease-in-out_infinite_alternate]" />
    </div>
  );
}

function Failed({
  error,
  onRetry,
  onTypeIn,
}: {
  error: ScanFailure;
  onRetry: () => void;
  onTypeIn: () => void;
}) {
  const copy = en.scan.errors[error];
  // The daily limit has no retry: scanning again won't help today.
  const retryLabel = "retry" in copy ? copy.retry : null;
  return (
    <>
      <div
        role="alert"
        className="mt-10 flex flex-col items-center gap-2.5 text-center"
      >
        <BillToucan pose={POSES[error]} size={180} />
        <h1 className="font-display text-[30px] leading-[1.1] font-bold">
          {copy.title}
        </h1>
        <p className="text-sub max-w-[290px] text-[15px] leading-normal font-bold">
          {copy.body}
        </p>
        <span className="bg-glass mt-1 rounded-full px-3 py-1.5 text-[13px] font-extrabold">
          {en.scan.nothingAdded}
        </span>
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        {retryLabel && (
          <button
            type="button"
            onClick={onRetry}
            className="font-display bg-btn-bg text-btn-fg shadow-chunk-lg flex h-[60px] w-full items-center justify-center rounded-full text-[19px] font-semibold"
          >
            {retryLabel}
          </button>
        )}
        <button type="button" onClick={onTypeIn} className={outline}>
          {en.scan.typeInstead}
        </button>
      </div>
    </>
  );
}
