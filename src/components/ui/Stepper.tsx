"use client";

import { Icon } from "./Icon";

/** A whole number with − and + around it. The number can be typed too. */
export function Stepper({
  id,
  label,
  value,
  onChange,
  less,
  more,
  invalid = false,
  describedBy,
  warn = false,
}: {
  id?: string;
  /** Accessible name when there is no visible <label>. */
  label?: string;
  value: string;
  onChange: (value: string) => void;
  less: string;
  more: string;
  invalid?: boolean;
  describedBy?: string;
  /** Yellow outline, inside a "please check" row. */
  warn?: boolean;
}) {
  const n = /^\d+$/.test(value.trim()) ? Number(value) : 1;
  const button = "grid size-11 shrink-0 place-items-center rounded-full";
  return (
    <div
      className={`bg-field text-card-fg focus-within:border-card-fg flex h-12 items-center rounded-full border-2 ${
        invalid ? "border-bad-fg" : warn ? "border-warn-fg" : "border-line"
      }`}
    >
      <button
        type="button"
        aria-label={less}
        disabled={n <= 1}
        onClick={() => onChange(String(n - 1))}
        className={`${button} disabled:opacity-40`}
      >
        <Icon name="minus" size={18} strokeWidth={2.6} />
      </button>
      <input
        id={id}
        aria-label={label}
        value={value}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        className="text-body w-7 bg-transparent text-center font-bold outline-none"
      />
      <button
        type="button"
        aria-label={more}
        onClick={() => onChange(String(n + 1))}
        className={button}
      >
        <Icon name="plus" size={18} strokeWidth={2.6} />
      </button>
    </div>
  );
}
