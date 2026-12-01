import { Critter } from "@/components/mascot/Critter";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import type { AnimalKind } from "@/lib/bill/animals";
import { copyText } from "@/lib/share/copy";
import type { Snapshot } from "@/lib/publish/types";
import { CopyButton } from "./CopyButton";

/** "Pay Ayu": where each receiver wants the money, with Copy (payment-info design). */
export function PayToSection({
  payTo,
  name,
  animal,
}: {
  payTo: NonNullable<Snapshot["payTo"]>;
  name: (id: string) => string;
  animal: (id: string) => AnimalKind;
}) {
  return (
    <>
      {payTo.map((entry) => {
        const headingId = `pay-${entry.personId}`;
        return (
          <section
            key={entry.personId}
            aria-labelledby={headingId}
            className="bg-card text-card-fg shadow-chunk flex flex-col gap-1 rounded-3xl px-4 py-3.5"
          >
            <h2
              id={headingId}
              className="font-display mb-1 flex items-center gap-2 text-[19px] font-semibold"
            >
              <Critter kind={animal(entry.personId)} size={30} />
              {fill(en.view.payTo, { name: name(entry.personId) })}
            </h2>
            <ul className="flex flex-col">
              {entry.methods.map((m, i) => {
                const numberId = `${headingId}-n${i}`;
                return (
                  <li
                    key={i}
                    className={`flex min-h-11 items-center gap-2 py-1.5 ${i > 0 ? "border-line border-t-2 border-dashed" : ""}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-card-sub text-[13px] font-extrabold [overflow-wrap:anywhere]">
                        {m.provider}
                      </p>
                      <p
                        id={numberId}
                        className="font-display text-lg font-bold [overflow-wrap:anywhere]"
                      >
                        {m.number}
                      </p>
                      {m.holder && (
                        <p className="text-card-sub text-[13px] font-bold [overflow-wrap:anywhere]">
                          {fill(en.view.holder, { holder: m.holder })}
                        </p>
                      )}
                    </div>
                    <CopyButton
                      text={copyText(m.number)}
                      label={fill(en.view.copyNumber, {
                        provider: m.provider,
                      })}
                      targetId={numberId}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
