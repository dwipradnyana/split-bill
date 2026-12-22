import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import type { PaymentMethod } from "@/lib/bill";
import type { Transfer } from "@/lib/calc";
import { amountText, copyText } from "@/lib/share/copy";
import { CopyButton } from "./CopyButton";

/**
 * What one person has to pay someone: the amount and where to send it, each
 * with Copy (FR-52, FR-53). It sits inside that person's own card.
 */
export function PayBlock({
  transfer: t,
  currency,
  money,
  name,
  methods,
}: {
  transfer: Transfer;
  currency: string;
  /** With the currency, e.g. "IDR 28,875". */
  money: (n: number) => string;
  name: (id: string) => string;
  methods: readonly PaymentMethod[];
}) {
  const id = `pay-${t.from}-${t.to}`;
  const rows = [
    {
      label: fill(en.view.amountTo, { name: name(t.to) }),
      value: money(t.amount),
      copy: amountText(t.amount, currency),
      copyLabel: fill(en.view.copyAmount, {
        from: name(t.from),
        to: name(t.to),
      }),
    },
    ...methods.map((m) => ({
      label: m.holder
        ? fill(en.view.account, { provider: m.provider, holder: m.holder })
        : m.provider,
      value: m.number,
      copy: copyText(m.number),
      copyLabel: fill(en.view.copyNumber, { provider: m.provider }),
    })),
  ];
  return (
    <ul className="bg-field rounded-inner divide-line flex flex-col divide-y px-3">
      {rows.map((r, i) => (
        <li key={i} className="flex items-center justify-between gap-2 py-2.5">
          <span className="flex min-w-0 flex-col">
            <span className="text-detail font-medium [overflow-wrap:anywhere]">
              {r.label}
            </span>{" "}
            <span
              id={`${id}-${i}`}
              className="font-display text-head self-start font-semibold [overflow-wrap:anywhere]"
            >
              {r.value}
            </span>
          </span>
          <CopyButton
            text={r.copy}
            label={r.copyLabel}
            targetId={`${id}-${i}`}
          />
        </li>
      ))}
    </ul>
  );
}
