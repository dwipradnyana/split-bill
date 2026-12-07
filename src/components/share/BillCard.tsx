import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { breakdown } from "@/components/bill/PersonCard";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  animalFor,
  animalStyle,
  displayTitle,
  formatBillDate,
  type StoredBill,
} from "@/lib/bill";
import type { BillResult, Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";

/** Width of the generated image in px (FR-21). */
export const CARD_WIDTH = 1080;

/**
 * Fixed light palette (design Version 3): the image always uses a light
 * theme so it reads well in chat (NFR-5). Text sizes never shrink; long
 * bills just get taller (FR-25).
 */
const C = {
  bg: "#FFF6E9",
  card: "#FFFFFF",
  ink: "#1C1530",
  sub: "#5A5170",
  line: "#E5DCCB",
  header: "#138A55",
};

const display = "var(--font-fredoka), system-ui, sans-serif";
const body = "var(--font-nunito), system-ui, sans-serif";

/**
 * The shareable bill card (FR-21, FR-22). Rendered off-screen and turned
 * into a PNG. Inline styles only, so the image never depends on the screen
 * colors or on Tailwind classes. No payment details (FR-23).
 */
export function BillCard({
  bill,
  result,
  footer,
  locale,
}: {
  bill: StoredBill;
  result: BillResult;
  /** The view link, when there is one. */
  footer?: string;
  locale?: string;
}) {
  const money = (n: number) =>
    `${bill.currency} ${formatAmount(n, bill.currency, locale)}`;
  const index = (id: string) => bill.people.findIndex((p) => p.id === id);
  const name = (id: string) => bill.people[index(id)]?.name ?? "?";
  const animal = (id: string) =>
    animalFor(bill.people[index(id)] ?? {}, Math.max(index(id), 0));
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));

  const row = (label: string, value: string, bold = false) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 24,
        fontSize: 32,
        lineHeight: 1.35,
        fontWeight: bold ? 800 : 700,
      }}
    >
      <span style={{ overflowWrap: "anywhere" }}>{label}</span>
      <span style={{ whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );

  return (
    <div
      style={{
        width: CARD_WIDTH,
        boxSizing: "border-box",
        background: C.bg,
        color: C.ink,
        fontFamily: body,
        fontVariantNumeric: "tabular-nums",
        display: "flex",
        flexDirection: "column",
        gap: 28,
        paddingBottom: 48,
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          padding: "40px 48px",
          background: C.header,
          color: "#FFFFFF",
        }}
      >
        <BillToucan pose="party" size={200} />
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: display,
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.1,
              overflowWrap: "anywhere",
            }}
          >
            {displayTitle(bill)}
          </div>
          <div style={{ fontSize: 34, fontWeight: 700, marginTop: 10 }}>
            {formatBillDate(bill.date)} · {money(result.total)}
          </div>
        </div>
      </header>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 24,
          padding: "0 48px",
        }}
      >
        {result.people.map((p) => {
          const kind = animal(p.personId);
          return (
            <section
              key={p.personId}
              style={{
                background: animalStyle(kind).card,
                borderRadius: 48,
                padding: 36,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <Critter kind={kind} size={88} bg={C.bg} />
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontFamily: display,
                    fontSize: 46,
                    fontWeight: 600,
                    overflowWrap: "anywhere",
                  }}
                >
                  {name(p.personId)}
                </span>
                <span
                  style={{
                    fontFamily: display,
                    fontSize: 54,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                  }}
                >
                  {money(p.total)}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {breakdown(p, itemById, money).map((l, i) => (
                  <div key={i}>{row(l.label, l.amount)}</div>
                ))}
              </div>
            </section>
          );
        })}

        <section
          style={{
            background: C.ink,
            color: "#FFFFFF",
            borderRadius: 40,
            padding: 36,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontFamily: display, fontSize: 40, fontWeight: 600 }}>
            {en.card.settle}
          </div>
          {result.settlement.length === 0 ? (
            <div style={{ fontSize: 32, fontWeight: 700 }}>
              {result.issues.some((i) => i.type === "payerMismatch")
                ? en.card.notFinal
                : en.card.nobodyPays}
            </div>
          ) : (
            result.settlement.map((t, i) => (
              <div key={i}>
                {row(`${name(t.from)} → ${name(t.to)}`, money(t.amount), true)}
              </div>
            ))
          )}
          {result.settlement.length > 0 &&
            result.issues.some((i) => i.type === "receiptMismatch") && (
              <div style={{ fontSize: 28, fontWeight: 700 }}>
                {en.card.receiptOff}
              </div>
            )}
        </section>

        <section
          style={{
            background: C.card,
            borderRadius: 40,
            padding: 36,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ fontFamily: display, fontSize: 40, fontWeight: 600 }}>
            {en.card.billTotals}
          </div>
          {row(en.card.subtotal, money(result.subtotal))}
          {result.discount > 0 &&
            row(en.card.discount, `−${money(result.discount)}`)}
          {result.service > 0 && row(en.card.service, money(result.service))}
          {result.tax > 0 && row(en.card.tax, money(result.tax))}
          <div
            style={{
              borderTop: `3px dashed ${C.line}`,
              marginTop: 8,
              paddingTop: 12,
            }}
          >
            {row(en.card.total, money(result.total), true)}
          </div>
        </section>
      </div>

      <footer
        style={{
          padding: "0 56px",
          fontSize: 28,
          fontWeight: 800,
          color: C.sub,
          overflowWrap: "anywhere",
        }}
      >
        {footer ? fill(en.card.details, { link: footer }) : en.card.footer}
      </footer>
    </div>
  );
}
