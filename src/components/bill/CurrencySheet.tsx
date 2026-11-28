"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { CURRENCY_CODES } from "@/lib/money";

const names = new Intl.DisplayNames(["en"], { type: "currency" });

/** "IDR · Indonesian Rupiah". */
export function currencyLabel(code: string): string {
  return `${code} · ${names.of(code) ?? code}`;
}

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

  return (
    <Sheet
      open={open}
      onClose={() => {
        setQuery("");
        onClose();
      }}
      title={en.currency.title}
    >
      <label className="border-line bg-field flex h-12 items-center gap-2 rounded-full border-2 px-4">
        <Icon name="search" size={20} className="text-card-sub" />
        <span className="sr-only">{en.currency.search}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={en.currency.search}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none"
        />
      </label>
      <ul className="-mx-1 max-h-[50dvh] overflow-y-auto px-1">
        {matches.map((c) => (
          <li key={c.code}>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                onPick(c.code);
              }}
              aria-current={c.code === current ? "true" : undefined}
              className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left ${c.code === current ? "bg-card-fg text-card" : ""}`}
            >
              <span className="w-11 font-extrabold">{c.code}</span>
              <span className="flex-1">{c.name}</span>
              {c.code === current && <Icon name="check" size={20} />}
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="text-card-sub px-3 py-4 font-bold">
            {fill(en.currency.noMatch, { q: query })}
          </li>
        )}
      </ul>
    </Sheet>
  );
}
