"use client";

import { useId } from "react";
import { ANIMALS, type AnimalKind } from "@/lib/bill/animals";
import { Critter } from "./Critter";

/**
 * The 8 animals as a radio group (FR-3b). Native radios underneath, so
 * arrow keys and screen readers work as they do for any radio group.
 */
export function AnimalPicker({
  label,
  value,
  onChange,
  size = 34,
}: {
  label: string;
  value: AnimalKind;
  onChange: (kind: AnimalKind) => void;
  size?: number;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-4 justify-items-center gap-2"
    >
      {ANIMALS.map((a) => (
        <label
          key={a.kind}
          className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:checked]:shadow-[0_0_0_3px_var(--card-fg)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--card-fg)]"
        >
          <input
            type="radio"
            name={name}
            value={a.kind}
            checked={value === a.kind}
            onChange={() => onChange(a.kind)}
            aria-label={a.name}
            className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0"
          />
          <Critter kind={a.kind} size={size} bg="#FFF6E9" />
        </label>
      ))}
    </div>
  );
}
