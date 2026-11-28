import type { AnimalKind } from "@/lib/bill/animals";
import { Critter } from "./Critter";

/** Overlapping faces of the people on a bill, then "+N" (Home list). */
export function CritterStack({
  kinds,
  max = 3,
  size = 32,
}: {
  kinds: readonly AnimalKind[];
  max?: number;
  size?: number;
}) {
  const shown = kinds.slice(0, max);
  const rest = kinds.length - shown.length;
  return (
    <span className="flex shrink-0" aria-hidden="true">
      {shown.map((kind, i) => (
        <Critter
          key={i}
          kind={kind}
          size={size}
          className={i > 0 ? "-ml-3 ring-2 ring-[var(--card)]" : ""}
        />
      ))}
      {rest > 0 && (
        <span
          className="bg-ink -ml-3 grid place-items-center rounded-full text-[11px] font-extrabold text-white ring-2 ring-[var(--card)]"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
