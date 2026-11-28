import Link from "next/link";
import type { ReactNode } from "react";

const pill =
  "font-display bg-btn-bg text-btn-fg shadow-chunk-lg flex h-[60px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[19px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg";

/**
 * The screen's main action: a 60 px pill in the screen's button colors
 * (design Version 3).
 * Renders a link when `href` is given, else a button. When disabled, shows a
 * muted pill and the reason above it.
 */
export function PrimaryAction({
  children,
  href,
  onClick,
  disabled = false,
  disabledReason,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  disabledReason?: string;
}) {
  if (disabled) {
    return (
      <div className="flex flex-col gap-2">
        {disabledReason && (
          <p role="status" className="text-sub text-center text-sm font-bold">
            {disabledReason}
          </p>
        )}
        <button
          type="button"
          disabled
          className="bg-glass text-fg font-display flex h-[60px] items-center justify-center rounded-full text-lg font-semibold"
        >
          {children}
        </button>
      </div>
    );
  }
  if (href) {
    return (
      <Link href={href} className={pill}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={pill}>
      {children}
    </button>
  );
}
