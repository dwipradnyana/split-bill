import { useState } from "react";
import { Critter } from "@/components/mascot/Critter";
import { Sheet } from "@/components/ui/Sheet";
import { sheetMain, sheetQuiet } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import type { Look } from "@/lib/bill";
import type { Person } from "@/lib/calc";

/** The draw is only a preview. Saving a payer requires a separate tap. */
export function PayerDraw({
  people,
  look,
  onPick,
}: {
  people: Person[];
  look: (id: string) => Look;
  onPick: (id: string) => void;
}) {
  const [draw, setDraw] = useState<{ id: string } | null>(null);
  const chosen = people.find((p) => p.id === draw?.id);
  const roll = () =>
    setDraw({ id: people[Math.floor(Math.random() * people.length)].id });
  if (people.length < 2) return null;
  return (
    <>
      <button
        type="button"
        onClick={roll}
        className="secondary text-detail flex min-h-11 items-center justify-center gap-2 rounded-full"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <rect
            x="2"
            y="2"
            width="16"
            height="16"
            rx="4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          {[6, 10, 14].map((x) => (
            <circle key={x} cx={x} cy={x} r="1.5" />
          ))}
        </svg>
        {en.draw.start}
      </button>
      <Sheet
        open={!!chosen}
        title={en.draw.title}
        onClose={() => setDraw(null)}
      >
        {chosen && (
          <>
            <div
              className="flex flex-col items-center gap-2 text-center"
              role="status"
            >
              <Critter {...look(chosen.id)} size={76} />
              <p className="font-display text-title max-w-full font-semibold [overflow-wrap:anywhere]">
                {chosen.name}
              </p>
              <p className="text-detail text-card-sub">{en.draw.note}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className={sheetQuiet} onClick={roll}>
                {en.draw.again}
              </button>
              <button
                type="button"
                className={sheetMain}
                onClick={() => {
                  setDraw(null);
                  onPick(chosen.id);
                }}
              >
                {en.draw.apply}
              </button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
