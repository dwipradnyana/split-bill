import Link from "next/link";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { Icon } from "./Icon";

/** Number of steps in the owner flow (Setup → Items → Extras → Summary → Share). */
export const STEP_COUNT = 5;

/** Round 48 px back link, used on every inner screen. */
export function BackLink({
  href,
  label = en.common.back,
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="bg-card focus-visible:outline-fg grid size-12 place-items-center rounded-full focus-visible:outline-2"
    >
      <Icon name="back" />
    </Link>
  );
}

/** Back button, progress dots and "01/05" (Version 2 header). */
export function StepHeader({
  step,
  backHref,
  backLabel,
}: {
  step: number;
  backHref: string;
  backLabel?: string;
}) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <header className="flex items-center justify-between">
      <BackLink href={backHref} label={backLabel} />
      <div
        role="img"
        aria-label={fill(en.common.step, { n: step, total: STEP_COUNT })}
        className="flex gap-1.5"
      >
        {Array.from({ length: STEP_COUNT }, (_, i) => (
          <span
            key={i}
            className={`h-2 rounded-full ${i + 1 === step ? "w-7" : "w-2"} ${i < step ? "bg-accent" : "bg-card2"}`}
          />
        ))}
      </div>
      <span
        aria-hidden="true"
        className="text-muted w-12 text-right text-[13px] font-semibold tabular-nums"
      >
        {pad(step)}/{pad(STEP_COUNT)}
      </span>
    </header>
  );
}
