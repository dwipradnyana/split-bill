"use client";

import { useId, useState } from "react";
import { Divider, SettingRow } from "@/components/ui/Parts";
import { Sheet } from "@/components/ui/Sheet";
import { field, labelText, sheetMain } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { displayTitle, type StoredBill } from "@/lib/bill";
import { CurrencySheet } from "./CurrencySheet";

export type Details = Pick<StoredBill, "title" | "date" | "currency">;

/** Title, date and currency of a bill (FR-1, FR-2). */
export function DetailsSheet({
  details,
  onClose,
  onSave,
}: {
  details: Details;
  onClose: () => void;
  onSave: (details: Details) => void;
}) {
  const [draft, setDraft] = useState(details);
  const [picking, setPicking] = useState(false);
  const ids = { title: useId(), date: useId() };
  return (
    <>
      <Sheet open onClose={onClose} title={en.setup.details} keepTyped>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(draft);
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.title} className={labelText}>
              {en.setup.titleLabel}
            </label>
            <input
              id={ids.title}
              value={draft.title}
              maxLength={100}
              onChange={(e) => {
                const title = e.target.value;
                setDraft((d) => ({ ...d, title }));
              }}
              placeholder={displayTitle({ title: "", date: draft.date })}
              autoComplete="off"
              enterKeyHint="done"
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.date} className={labelText}>
              {en.setup.date}
            </label>
            <input
              id={ids.date}
              type="date"
              required
              value={draft.date}
              onChange={(e) => {
                const date = e.target.value;
                if (date) setDraft((d) => ({ ...d, date }));
              }}
              className={`${field} appearance-none`}
            />
          </div>
          <div className="flex flex-col">
            <Divider />
            <SettingRow
              title={en.setup.currency}
              sub={en.setup.currencyNote}
              value={draft.currency}
              onClick={() => setPicking(true)}
            />
            <Divider />
          </div>
          <div className="flex">
            <button type="submit" className={sheetMain}>
              {en.common.save}
            </button>
          </div>
        </form>
      </Sheet>
      {picking && (
        <CurrencySheet
          open
          current={draft.currency}
          onClose={() => setPicking(false)}
          onPick={(currency) => {
            setDraft((d) => ({ ...d, currency }));
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
