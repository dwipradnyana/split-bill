import Link from "next/link";
import type { ReactNode } from "react";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { Icon } from "./Icon";
import { glassIcon } from "./styles";

/** Number of steps in the owner flow (Setup → Items → Who paid → Summary → Share). */
export const STEP_COUNT = 5;

/** Round 44 px back link on the screen's glass, used on every inner screen. */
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
    <Link href={href} aria-label={label} className={glassIcon}>
      <Icon name={icon} size={20} strokeWidth={2.4} />
    </Link>
  );
}

/** Small translucent label in a screen header. */
export function HeaderPill({ children }: { children: ReactNode }) {
  return (
    <span className="bg-glass text-fg text-cap rounded-full px-3 py-1.5 font-semibold">
      {children}
    </span>
  );
}

/** Back button, "Step n of 5" with a bar per step, and a home button. */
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
      <div className="flex flex-col items-center gap-1.5">
        <span className="text-cap font-semibold">
          {fill(en.common.step, { n: step, total: STEP_COUNT })}
        </span>
        <span className="flex gap-1" aria-hidden="true">
          {Array.from({ length: STEP_COUNT }, (_, i) => (
            <span
              key={i}
              className={`h-1 w-6 rounded-full ${i < step ? "bg-btn-bg" : "bg-glass"}`}
            />
          ))}
        </span>
      </div>
      {/* Every change is already saved, so leaving loses nothing. */}
      <BackLink href="/" label={en.common.backHome} icon="home" />
    </header>
  );
}
