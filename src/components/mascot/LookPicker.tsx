"use client";

import { useId } from "react";
import { ANIMALS, WEARS, type Look } from "@/lib/bill/animals";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { labelText } from "@/components/ui/styles";
import { Critter } from "./Critter";

/**
 * The 16 animals and 6 things to wear, as two radio groups (FR-3b). Native
 * radios underneath, so arrow keys and screen readers work as they do for
 * any radio group.
 */
export function LookPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Look;
  onChange: (look: Look) => void;
}) {
  const group = useId();
  const option = (
    key: string,
    label: string,
    checked: boolean,
    look: Look,
    size: string,
    face: number,
  ) => (
    <label
      key={key}
      className={`relative grid cursor-pointer place-items-center rounded-full border-[3px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--card-fg)] ${size} ${
        checked ? "border-card-fg" : "border-transparent"
      }`}
    >
      <input
        type="radio"
        name={`${group}-${key.split(":")[0]}`}
        checked={checked}
        onChange={() => onChange(look)}
        aria-label={label}
        className="absolute inset-[-3px] m-0 cursor-pointer appearance-none opacity-0"
      />
      <Critter {...look} size={face} />
    </label>
  );
  return (
    <>
      <div className="flex flex-col gap-2">
        <span className={labelText} aria-hidden="true">
          {en.look.animal}
        </span>
        <div
          role="radiogroup"
          aria-label={fill(en.look.animalFor, { name })}
          className="grid grid-cols-6 justify-items-center gap-x-1 gap-y-2"
        >
          {ANIMALS.map((a) =>
            option(
              `a:${a.kind}`,
              a.name,
              value.kind === a.kind,
              { kind: a.kind, ...(value.wear ? { wear: value.wear } : {}) },
              "size-[50px]",
              38,
            ),
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className={labelText} aria-hidden="true">
          {en.look.wear}
        </span>
        <div
          role="radiogroup"
          aria-label={fill(en.look.wearFor, { name })}
          className="flex justify-between"
        >
          {option(
            "w:none",
            en.look.wearNone,
            !value.wear,
            { kind: value.kind },
            "size-[46px]",
            34,
          )}
          {WEARS.map((w) =>
            option(
              `w:${w.kind}`,
              w.name,
              value.wear === w.kind,
              { kind: value.kind, wear: w.kind },
              "size-[46px]",
              34,
            ),
          )}
        </div>
      </div>
    </>
  );
}
