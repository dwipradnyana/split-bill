"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";

/** Selects the element's text so it can be copied by hand. */
function selectText(id: string) {
  const el = document.getElementById(id);
  const sel = window.getSelection();
  if (!el || !sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Copies `text` and says "Copied" for 2 s (payment-info design). Without a
 * clipboard, selects the shown text (`targetId`) for a manual copy.
 */
export function CopyButton({
  text,
  label,
  targetId,
}: {
  text: string;
  /** Accessible name, e.g. "Copy BCA number". */
  label: string;
  targetId: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      selectText(targetId);
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={copy}
      className={`flex h-11 shrink-0 items-center gap-1 rounded-full border-2 px-3 text-[13px] font-extrabold ${
        copied
          ? "border-ok-fg bg-ok-fg text-card"
          : "border-card-fg text-card-fg"
      }`}
    >
      <Icon name={copied ? "check" : "copy"} size={16} strokeWidth={2.6} />
      <span aria-live="polite">{copied ? en.view.copied : en.view.copy}</span>
    </button>
  );
}
