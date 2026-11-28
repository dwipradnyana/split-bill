"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { en } from "@/i18n/en";
import { Icon } from "./Icon";

/**
 * Bottom sheet on a native <dialog>: the browser handles focus trapping,
 * Escape and the inert background. Tapping the backdrop closes it.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="bg-card text-card-fg m-0 mx-auto mt-auto max-h-[85dvh] w-full max-w-md rounded-t-[32px] p-0"
    >
      <div className="flex flex-col gap-4 px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3 pl-2">
          <h2 id={titleId} className="font-display text-[22px] font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={en.common.close}
            className="bg-field grid size-11 shrink-0 place-items-center rounded-full"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** "Are you sure?" sheet with a destructive confirm button. */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-card-sub px-2 font-bold">{message}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onClose}
          className="bg-field text-card-fg font-display h-12 rounded-full text-[17px] font-semibold"
        >
          {en.common.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="bg-card-fg text-card font-display h-12 rounded-full text-[17px] font-semibold"
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
