import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { mainButton, secondButton } from "./styles";

/**
 * The screen's main action: a 52 px orange pill. Renders a link when `href`
 * is given, else a button. `second` is the quiet button beside or below it.
 * When disabled, shows a muted pill and the reason above it.
 */
export function PrimaryAction({
  children,
  href,
  onClick,
  onNavigate,
  icon,
  second = false,
  disabled = false,
  disabledReason,
  className = "w-full",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  /** With `href`: runs before leaving; `preventDefault()` stays here. */
  onNavigate?: (e: { preventDefault: () => void }) => void;
  icon?: IconName;
  second?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  /** Width classes; full width by default. */
  className?: string;
}) {
  const look = `${second ? secondButton : mainButton} ${className}`;
  const content = (
    <>
      {icon && <Icon name={icon} size={20} strokeWidth={2.6} />}
      {children}
    </>
  );
  if (disabled) {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        {disabledReason && (
          <p
            role="status"
            className="text-sub text-detail text-center font-medium"
          >
            {disabledReason}
          </p>
        )}
        <button type="button" disabled className={secondButton}>
          {content}
        </button>
      </div>
    );
  }
  if (href) {
    return (
      <Link href={href} onNavigate={onNavigate} className={look}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={look}>
      {content}
    </button>
  );
}
