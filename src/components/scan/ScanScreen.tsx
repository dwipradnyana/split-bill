"use client";

import { StickyActionBar } from "@/components/StickyActionBar";
import { BillToucan } from "@/components/mascot/BillToucan";
import { REGULARS, Sitter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { glassIcon } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import type { ScanFailure } from "@/lib/scan/client";

/** "Scan receipt" with a close button, on every scan screen. */
export function ScanHeader({ onClose }: { onClose: () => void }) {
  return (
    <header className="flex items-center justify-between">
      <span className="size-11" aria-hidden="true" />
      <span className="text-cap font-semibold">{en.scan.pill}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label={en.common.close}
        className={glassIcon}
      >
        <Icon name="close" size={20} strokeWidth={2.4} />
      </button>
    </header>
  );
}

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
  if (state.kind === "failed") {
    const copy = en.scan.errors[state.error];
    // The daily limit has no retry: scanning again won't help today.
    const retry = "retry" in copy ? copy.retry : null;
    const newPhoto = state.error === "unreadable" || state.error === "nothing";
    return (
      <MessageScreen
        color="scan"
        header={<ScanHeader onClose={onClose} />}
        pose={state.error === "limit" ? "sleep" : "think"}
        title={copy.title}
        body={copy.body}
        tag={en.scan.nothingAdded}
        alert
      >
        {retry && (
          <PrimaryAction
            icon={newPhoto ? "camera" : undefined}
            onClick={onRetry}
          >
            {retry}
          </PrimaryAction>
        )}
        <PrimaryAction second={retry !== null} onClick={onTypeIn}>
          {retry ? en.scan.typeInstead : en.home.type}
        </PrimaryAction>
      </MessageScreen>
    );
  }
  return (
    <Screen color="scan">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <ScanHeader onClose={onClose} />
        <div className="workspace scan-progress">
          <ReceiptSketch />
          <div className="mt-6 flex items-center justify-center gap-3">
            <BillToucan pose="receipt" size={84} className="shrink-0" />
            <div role="status" className="flex flex-col gap-1">
              <h1 className="font-display text-amount font-semibold">
                {state.kind === "preparing"
                  ? en.scan.preparing
                  : en.scan.reading}
              </h1>
              <p className="text-detail font-medium">{en.scan.readingHint}</p>
            </div>
          </div>
          <StickyActionBar>
            <PrimaryAction second onClick={onClose}>
              {en.scan.cancel}
            </PrimaryAction>
          </StickyActionBar>
        </div>
      </main>
    </Screen>
  );
}

/** Two regulars peek over a receipt while a line moves over it (decoration). */
function ReceiptSketch() {
  const bar = "bg-line h-2.5 rounded-full";
  const lines = (widths: number[]) =>
    widths.map((w) => (
      <div key={w} className="flex justify-between">
        <span className={bar} style={{ width: w }} />
        <span className={`${bar} w-10`} />
      </div>
    ));
  return (
    <div aria-hidden="true" className="mt-6 flex flex-col items-center">
      <div className="flex justify-center gap-6">
        <Sitter {...REGULARS[0]} size={78} chair={false} />
        <Sitter {...REGULARS[3]} size={78} chair={false} />
      </div>
      <div className="bg-card text-card-fg shadow-card rounded-card relative flex w-[232px] flex-col gap-4 px-5 py-6">
        <span className="font-display text-head text-center font-semibold">
          {en.scan.sketch}
        </span>
        {lines([104, 84, 116, 72])}
        <div className="bg-line h-px" />
        {lines([60, 92])}
        <div className="bg-btn-bg absolute inset-x-[-14px] top-[128px] h-1.5 rounded-full motion-safe:animate-[scanline_2.4s_ease-in-out_infinite_alternate]" />
      </div>
    </div>
  );
}
