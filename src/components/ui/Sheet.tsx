"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { en } from "@/i18n/en";
import { Icon } from "./Icon";
import { fieldIcon, sheetDelete, sheetQuiet } from "./styles";

/**
 * Bottom sheet on a native <dialog>: the browser handles focus trapping,
 * Escape and the inert background. Tapping the backdrop closes it, except in
 * a form (`keepTyped`) once something was typed: a stray tap must not lose it.
 */
export function Sheet({
  open,
  onClose,
  title,
  keepTyped = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  keepTyped?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const typed = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      typed.current = false;
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onInput={() => {
        typed.current = true;
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        if (!(keepTyped && typed.current)) onClose();
      }}
      className="bg-card text-card-fg rounded-t-card m-0 mx-auto mt-auto max-h-[85dvh] w-full max-w-md p-0"
    >
      <div className="flex flex-col gap-4 px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2
            id={titleId}
            className="font-display text-amount min-w-0 font-semibold [overflow-wrap:anywhere]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={en.common.close}
            className={fieldIcon}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/**
 * "Are you sure?" sheet. Both buttons say what they do ("Keep Budi",
 * "Remove"), and `picture` shows who or what it is about.
 */
export function ConfirmSheet({
  open,
  title,
  message,
  picture,
  confirmLabel,
  keepLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  picture?: ReactNode;
  confirmLabel: string;
  keepLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex items-center gap-4">
        {picture}
        <p className="text-body flex-1 font-medium">{message}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={sheetQuiet}>
          {keepLabel}
        </button>
        <button type="button" onClick={onConfirm} className={sheetDelete}>
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
