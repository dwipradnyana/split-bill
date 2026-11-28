"use client";

import { Sheet } from "@/components/ui/Sheet";
import { en } from "@/i18n/en";

/** The short explanation the scan privacy note links to (FR-49). */
export function ScanPrivacySheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={en.scan.privacyTitle}>
      <div className="flex flex-col gap-3 px-2 text-[15px] leading-normal font-bold">
        {en.scan.privacyBody.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="bg-card-fg text-card font-display h-12 rounded-full text-[17px] font-semibold"
      >
        {en.common.done}
      </button>
    </Sheet>
  );
}
