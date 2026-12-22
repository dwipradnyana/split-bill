"use client";

import { Sheet } from "@/components/ui/Sheet";
import { sheetMain } from "@/components/ui/styles";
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
      <div className="text-body flex flex-col gap-3 font-medium">
        {en.scan.privacyBody.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <div className="flex">
        <button type="button" onClick={onClose} className={sheetMain}>
          {en.scan.privacyOk}
        </button>
      </div>
    </Sheet>
  );
}
