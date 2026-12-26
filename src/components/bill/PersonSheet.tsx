"use client";

import { useId, useState } from "react";
import { Sitter } from "@/components/mascot/Critter";
import { LookPicker } from "@/components/mascot/LookPicker";
import { Divider, SettingRow } from "@/components/ui/Parts";
import { Sheet } from "@/components/ui/Sheet";
import {
  detailText,
  errorText,
  field,
  labelText,
  sheetDanger,
  sheetMain,
  smallButton,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { randomLook, type Look, type PaymentMethod } from "@/lib/bill";
import { PaySheet, payToText } from "./PaySheet";

/**
 * One person: name, animal, something to wear and where to pay them (FR-3,
 * FR-3b). Used for people on a bill and for saved friends.
 */
export function PersonSheet({
  name: startName,
  look: startLook,
  payTo,
  note,
  removeLabel,
  onClose,
  onSave,
  onSavePay,
  onRemove,
}: {
  name: string;
  look: Look;
  payTo: readonly PaymentMethod[];
  note?: string;
  removeLabel: string;
  onClose: () => void;
  /** Returns what is wrong with the name, or null when saved. */
  onSave: (name: string, look: Look) => string | null;
  /** Payment details are saved on their own, right away. */
  onSavePay: (methods: PaymentMethod[]) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(startName);
  const [look, setLook] = useState(startLook);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const ids = { name: useId(), error: useId() };

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={fill(en.setup.editPerson, { name: startName })}
        keepTyped
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(onSave(name, look));
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex items-end gap-4">
            <Sitter {...look} size={92} className="shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <label htmlFor={ids.name} className={labelText}>
                {en.setup.personName}
              </label>
              <input
                id={ids.name}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? ids.error : undefined}
                className={field}
              />
              <button
                type="button"
                onClick={() => setLook((l) => randomLook(l))}
                className={`${smallButton} self-start`}
              >
                {en.look.surprise}
              </button>
            </div>
          </div>
          {error && (
            <p id={ids.error} role="alert" className={errorText}>
              {error}
            </p>
          )}
          <LookPicker name={startName} value={look} onChange={setLook} />
          <div className="flex flex-col">
            <Divider />
            <SettingRow
              title={fill(en.pay.details, { name: startName })}
              sub={payToText(payTo)}
              value={payTo.length > 0 ? en.extras.edit : en.extras.add}
              onClick={() => setPaying(true)}
            />
            <Divider />
          </div>
          {note && <p className={detailText}>{note}</p>}
          <div className="bg-card sticky bottom-0 flex gap-2 py-2">
            <button type="button" onClick={onRemove} className={sheetDanger}>
              {removeLabel}
            </button>
            <button type="submit" className={sheetMain}>
              {en.common.save}
            </button>
          </div>
        </form>
      </Sheet>
      {paying && (
        <PaySheet
          name={startName}
          value={payTo}
          onClose={() => setPaying(false)}
          onSave={(methods) => {
            onSavePay(methods);
            setPaying(false);
          }}
        />
      )}
    </>
  );
}
