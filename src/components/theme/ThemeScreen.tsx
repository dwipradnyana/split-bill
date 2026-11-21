"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { BackLink } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { ACCENTS, contrast, type Appearance } from "@/lib/theme";
import { setTheme, useTheme } from "./themeStore";

const MODES: { value: Appearance; label: string }[] = [
  { value: "system", label: en.theme.system },
  { value: "light", label: en.theme.light },
  { value: "dark", label: en.theme.dark },
];

/** Theme picker (Version 2): accent color and appearance, saved on the phone. */
export function ThemeScreen() {
  const theme = useTheme();
  const accentName = ACCENTS.find((a) => a.hex === theme.accent)?.name;

  return (
    <main className="flex flex-1 flex-col gap-3 px-4 pt-4 pb-6">
      <header className="flex items-center justify-between">
        <BackLink href="/" label={en.common.backHome} />
        <span className="text-muted text-[13px] font-semibold">
          {en.theme.savedOnPhone}
        </span>
      </header>

      <h1 className="font-display mx-1 mt-2.5 text-4xl leading-tight font-extrabold tracking-[-0.03em]">
        {en.theme.title}
      </h1>

      <section
        aria-label={en.theme.preview}
        className="bg-card grid grid-cols-2 gap-2.5 rounded-[32px] p-3.5"
      >
        <div className="bg-accent text-on-accent col-span-2 flex h-26 items-end justify-between rounded-3xl p-[18px]">
          <span className="font-display text-[28px] font-extrabold tracking-[-0.03em]">
            {en.home.newBill}
          </span>
          <span className="bg-on-accent text-accent grid size-[42px] place-items-center rounded-full">
            <Icon name="upRight" size={18} strokeWidth={2.4} />
          </span>
        </div>
        <div className="bg-card2 flex flex-col gap-1.5 rounded-[20px] p-3.5">
          <span className="text-muted text-xs">{en.theme.previewOwes}</span>
          <span className="font-display text-[22px] font-extrabold tabular-nums">
            40.425
          </span>
        </div>
        <div className="bg-card2 flex flex-col justify-between gap-1.5 rounded-[20px] p-3.5">
          <span className="bg-soft text-ink self-start rounded-full px-2.5 py-1 text-xs font-bold">
            {en.home.sharedBadge}
          </span>
          <span className="flex gap-1" aria-hidden="true">
            <span className="bg-accent h-2 w-[18px] rounded-full" />
            <span className="bg-line size-2 rounded-full" />
            <span className="bg-line size-2 rounded-full" />
          </span>
        </div>
      </section>

      <section className="bg-card flex flex-col gap-3 rounded-[28px] p-[18px]">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold">{en.theme.accent}</h2>
          <span className="text-muted text-[13px] font-semibold">
            {accentName}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label={en.theme.accent}
          className="grid grid-cols-4 justify-items-center gap-3"
        >
          {ACCENTS.map((a) => {
            const on = a.hex === theme.accent;
            const tick =
              contrast("#0B0B0F", a.hex) >= contrast("#FFFFFF", a.hex)
                ? "#0B0B0F"
                : "#FFFFFF";
            return (
              <button
                key={a.hex}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={a.name}
                onClick={() => setTheme({ accent: a.hex })}
                className="grid size-14 place-items-center rounded-full"
                style={{
                  background: a.hex,
                  color: tick,
                  boxShadow: on
                    ? "0 0 0 3px var(--card), 0 0 0 5px var(--fg)"
                    : "none",
                }}
              >
                {on && <Icon name="check" size={20} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-card flex flex-col gap-3 rounded-[28px] p-[18px]">
        <h2 className="text-[15px] font-bold">{en.theme.appearance}</h2>
        <div
          role="radiogroup"
          aria-label={en.theme.appearance}
          className="bg-card2 flex rounded-full p-1"
        >
          {MODES.map((m) => {
            const on = m.value === theme.appearance;
            return (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setTheme({ appearance: m.value })}
                className={`h-11 flex-1 rounded-full text-sm font-bold ${on ? "bg-fg text-bg" : "text-muted"}`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </section>

      <Link
        href="/"
        className="bg-accent text-on-accent mt-auto flex h-16 items-center justify-center rounded-full text-[17px] font-bold"
      >
        {en.common.done}
      </Link>
    </main>
  );
}
