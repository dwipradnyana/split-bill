import Link from "next/link";
import type { ReactNode } from "react";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { Icon } from "./Icon";

/** Number of steps in the owner flow (Setup → Items → Extras → Summary → Share). */
export const STEP_COUNT = 5;

/** Round 48 px back link on the screen's glass, used on every inner screen. */
export function BackLink({
  href,
  label = en.common.back,
  icon = "back",
}: {
  href: string;
  label?: string;
  icon?: "back" | "close" | "home";
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="bg-glass text-fg focus-visible:outline-fg grid size-12 shrink-0 place-items-center rounded-full focus-visible:outline-2"
    >
      <Icon name={icon} strokeWidth={2.4} />
    </Link>
  );
}

/** Small translucent label in the middle of a screen header. */
export function HeaderPill({ children }: { children: ReactNode }) {
  return (
    <span className="bg-glass text-fg inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-extrabold">
      {children}
    </span>
  );
}

/** Back button, "Step n of 5" pill and a home button (design Version 3). */
export function StepHeader({
  step,
  backHref,
  backLabel,
}: {
  step: number;
  backHref: string;
  backLabel?: string;
}) {
  return (
    <header className="flex items-center justify-between">
      <BackLink href={backHref} label={backLabel} />
      <HeaderPill>
        {fill(en.common.step, { n: step, total: STEP_COUNT })}
      </HeaderPill>
      {/* Every change is already saved, so leaving loses nothing. */}
      <BackLink href="/" label={en.common.backHome} icon="home" />
    </header>
  );
}
