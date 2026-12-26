import { useLayoutEffect, useRef } from "react";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { en } from "@/i18n/en";
import type { Look } from "@/lib/bill";

/**
 * Everyone's faces in a row (more rows when needed); tap one to switch it on
 * or off. With `everyone`, a last button switches all of them.
 */
export function FaceToggles({
  people,
  look,
  isOn,
  onToggle,
  labelFor,
  crownOn = false,
  everyone,
}: {
  people: readonly { id: string; name: string }[];
  look: (id: string) => Look;
  isOn: (id: string) => boolean;
  onToggle: (id: string) => void;
  /** Accessible name; the plain name when left out. */
  labelFor?: (name: string) => string;
  /** The one who is on wears a crown (who paid). */
  crownOn?: boolean;
  everyone?: { on: boolean; label: string; onToggle: () => void };
}) {
  const grid = useRef<HTMLDivElement>(null);
  const previous = useRef<string | undefined>(undefined);
  const payer = crownOn ? people.find((p) => isOn(p.id))?.id : undefined;
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = payer;
    if (
      !from ||
      !payer ||
      from === payer ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const faces = grid.current?.querySelectorAll<HTMLElement>("[data-animal]");
    const old = faces?.[people.findIndex((p) => p.id === from)];
    const next = faces?.[people.findIndex((p) => p.id === payer)];
    const crown = next?.querySelector<SVGGElement>("[data-crown]");
    if (!old || !next || !crown) return;
    const a = old.getBoundingClientRect(),
      b = next.getBoundingClientRect();
    if (!b.width) return;
    // Convert CSS distances to the avatar's 112-unit SVG viewBox.
    const dx = ((a.x + a.width / 2 - b.x - b.width / 2) * 112) / b.width;
    const dy = ((a.y - b.y) * 112) / b.height;
    crown.animate(
      [
        { transform: "translate(" + dx + "px," + dy + "px)" },
        { transform: "translate(" + dx / 2 + "px," + (dy / 2 - 42) + "px)" },
        { transform: "translate(0,0)" },
      ],
      { duration: 360, easing: "ease-out" },
    );
  }, [payer, people]);
  const compact = people.length >= 6;
  const box = compact
    ? "flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-inner border border-line px-1 aria-pressed:border-card-fg aria-pressed:bg-line"
    : "flex min-w-0 flex-col items-center gap-1";
  const text = compact
    ? "text-cap min-w-0 truncate"
    : "text-cap w-full truncate text-center";
  return (
    <div
      ref={grid}
      data-payers={crownOn || undefined}
      className={
        compact
          ? "grid grid-cols-3 gap-1.5"
          : "grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-x-1 gap-y-2"
      }
    >
      {people.map((p) => {
        const on = isOn(p.id);
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            aria-label={labelFor?.(p.name) ?? p.name}
            onClick={() => onToggle(p.id)}
            className={box}
          >
            <span
              className={
                compact
                  ? "shrink-0"
                  : `grid size-11 place-items-center rounded-full border-[3px] ${on ? "border-card-fg" : "border-line"}`
              }
            >
              <span className={on ? "flex" : "flex opacity-55"}>
                <Critter
                  {...look(p.id)}
                  reward={crownOn && on ? "crown" : undefined}
                  size={compact ? 26 : 34}
                />
              </span>
            </span>
            <span
              className={`${text} ${on ? "font-bold" : "text-card-sub font-medium"}`}
            >
              {p.name}
            </span>
          </button>
        );
      })}
      {everyone && (
        <button
          type="button"
          aria-pressed={everyone.on}
          aria-label={everyone.label}
          onClick={everyone.onToggle}
          className={box}
        >
          <span
            className={
              compact
                ? "shrink-0"
                : `grid size-11 place-items-center rounded-full border-2 ${
                    everyone.on
                      ? "border-card-fg bg-card-fg text-card"
                      : "border-card-sub border-dashed"
                  }`
            }
          >
            <Icon name="friends" size={20} />
          </span>
          <span className={`${text} font-medium`}>{en.items.all}</span>
        </button>
      )}
    </div>
  );
}
