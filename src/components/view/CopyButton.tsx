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
 * Copies `text` the old way, for in-app browsers (WhatsApp, Instagram) that
 * block the clipboard API. Uses a hidden field holding the plain text, so the
 * copy has no spaces or dashes. True if the browser says it copied.
 */
function legacyCopy(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "0";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  field.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  field.remove();
  return ok;
}

/**
 * Copies `text` and says "Copied" for 2 s (payment-info design). Without the
 * clipboard API it copies the plain text the old way; if that fails too, it
 * selects the shown text (`targetId`) for a manual copy.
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
      if (legacyCopy(text)) setCopied(true);
      else selectText(targetId);
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={copy}
      className={`text-detail flex h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 font-semibold ${
        copied
          ? "border-ok-bg bg-ok-bg text-ok-fg"
          : "border-card-sub text-card-fg"
      }`}
    >
      <Icon name={copied ? "check" : "copy"} size={16} strokeWidth={2.6} />
      <span aria-live="polite">{copied ? en.view.copied : en.view.copy}</span>
    </button>
  );
}
