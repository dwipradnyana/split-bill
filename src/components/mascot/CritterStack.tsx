import type { Look } from "@/lib/bill/animals";
import { Critter } from "./Critter";

/** Overlapping faces of the people on a bill, then "+N" (Home list). */
export function CritterStack({
  looks,
  max = 3,
  size = 26,
}: {
  looks: readonly Look[];
  max?: number;
  size?: number;
}) {
  const rest = looks.length - max;
  // With more people than fit, the last place goes to "+N".
  const shown = looks.slice(0, rest > 0 ? max - 1 : max);
  const ring = "border-card rounded-full border-2";
  return (
    <span className="flex shrink-0" aria-hidden="true">
      {shown.map((look, i) => (
        <span key={i} className={`${ring} ${i > 0 ? "-ml-3" : ""}`}>
          <Critter {...look} size={size} className="align-top" />
        </span>
      ))}
      {rest > 0 && (
        <span className={`${ring} -ml-3`}>
          <span
            className="bg-ink text-cap grid place-items-center rounded-full font-bold text-white"
            style={{ width: size, height: size }}
          >
            +{looks.length - shown.length}
          </span>
        </span>
      )}
    </span>
  );
}
