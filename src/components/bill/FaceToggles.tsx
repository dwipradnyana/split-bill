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
  const box = "flex w-[52px] flex-col items-center gap-1";
  const text = "text-cap w-full truncate text-center";
  return (
    <div className="grid grid-cols-[repeat(auto-fill,52px)] justify-between gap-y-2">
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
              className={`grid size-11 place-items-center rounded-full border-[3px] ${on ? "border-card-fg" : "border-line"}`}
            >
              <span className={on ? "flex" : "flex opacity-55"}>
                <Critter
                  {...look(p.id)}
                  reward={crownOn && on ? "crown" : undefined}
                  size={34}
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
            className={`grid size-11 place-items-center rounded-full border-2 ${
              everyone.on
                ? "border-card-fg bg-card-fg text-card"
                : "border-card-sub border-dashed"
            }`}
          >
            <Icon name="friends" size={20} />
          </span>
          <span className={`${text} font-medium`}>{en.items.all}</span>
        </button>
      )}
    </div>
  );
}
