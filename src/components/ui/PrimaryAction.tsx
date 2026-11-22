import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

const pill =
  "group flex h-14 items-center justify-between rounded-full pr-2 pl-5 text-base font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg";

function Arrow() {
  return (
    <span className="bg-on-accent text-accent grid size-10 place-items-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 group-active:translate-x-1">
      <Icon name="next" strokeWidth={2.4} />
    </span>
  );
}

/**
 * The screen's main action: a 64 px accent pill with an arrow (Version 2).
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
          <p
            role="status"
            className="text-warn text-center text-[13px] font-semibold"
          >
            {disabledReason}
          </p>
        )}
        <button
          type="button"
          disabled
          className="bg-card2 text-muted flex h-14 items-center justify-center rounded-full text-[17px] font-bold"
        >
          {children}
        </button>
      </div>
    );
  }
  if (href) {
    return (
      <Link href={href} className={`${pill} bg-accent text-on-accent`}>
        {children}
        <Arrow />
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${pill} bg-accent text-on-accent w-full`}
    >
      {children}
      <Arrow />
    </button>
  );
}
