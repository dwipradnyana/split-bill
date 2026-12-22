"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { detailText, labelText } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { CURRENCY_CODES } from "@/lib/money";

const names = new Intl.DisplayNames(["en"], { type: "currency" });

/** Searchable ISO 4217 list (FR-2). */
export function CurrencySheet({
  open,
  current,
  onPick,
  onClose,
}: {
  open: boolean;
  current: string;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const all = useMemo(
    () =>
      CURRENCY_CODES.map((code) => ({ code, name: names.of(code) ?? code })),
    [],
  );
  const q = query.trim().toLowerCase();
  const matches = all.filter(
    (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
  );
  const row = (c: { code: string; name: string }) => {
    const on = c.code === current;
    return (
      <li key={c.code}>
        <button
          type="button"
          onClick={() => onPick(c.code)}
          aria-current={on ? "true" : undefined}
          className={`text-body rounded-inner flex min-h-12 w-full items-center gap-3 px-3 text-left ${on ? "bg-field" : ""}`}
        >
          <span className="w-12 font-bold">{c.code}</span>{" "}
          <span className="flex-1 font-medium">{c.name}</span>
          {on && <Icon name="check" size={20} strokeWidth={3} />}
        </button>
      </li>
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title={en.currency.title}>
      <label className="border-line bg-field focus-within:border-card-fg flex h-12 items-center gap-2 rounded-full border-2 px-4">
        <Icon name="search" size={20} className="text-card-sub shrink-0" />
        <span className="sr-only">{en.currency.search}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={en.currency.search}
          autoComplete="off"
          className="text-body placeholder:text-card-sub min-w-0 flex-1 bg-transparent font-medium outline-none"
        />
      </label>
      <div className="flex h-[50dvh] flex-col gap-4 overflow-y-auto">
        {!q && (
          <div className="flex flex-col gap-1">
            <span className={labelText}>{en.currency.current}</span>
            <ul>
              {row({ code: current, name: names.of(current) ?? current })}
            </ul>
          </div>
        )}
        {matches.length === 0 ? (
          <p className={detailText}>
            {fill(en.currency.noMatch, { q: query.trim() })}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {!q && <span className={labelText}>{en.currency.all}</span>}
            <ul>
              {(q ? matches : matches.filter((c) => c.code !== current)).map(
                row,
              )}
            </ul>
          </div>
        )}
      </div>
    </Sheet>
  );
}
