import { en } from "@/i18n/en";
import { displayTitle, formatBillDate, type StoredBill } from "@/lib/bill";
import type { BillResult, Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";

/** Width of the generated image in px (FR-21). */
export const CARD_WIDTH = 1080;

/**
 * Fixed light palette: the image always uses a light theme so it reads well
 * in chat, whatever the app theme is (NFR-5). Text sizes never shrink; long
 * bills just get taller (FR-25).
 */
const C = {
  bg: "#f2f1ec",
  card: "#ffffff",
  line: "#dedcd4",
  text: "#111114",
  muted: "#5c5c66",
  accent: "#c6f432",
  onAccent: "#0b0b0f",
};

const font =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function portion(sharedBy: number): string {
  if (sharedBy <= 1) return "";
  return sharedBy === 2 ? "½" : `1/${sharedBy}`;
}

/**
 * The shareable bill card (FR-21, FR-22). Rendered off-screen and turned
 * into a PNG. Uses inline styles only, so the image never depends on the
 * app theme or on Tailwind classes. No payment details (FR-23).
 * `footer` is the slot for the view link (Phase 4).
 */
export function BillCard({
  bill,
  result,
  footer,
  locale,
}: {
  bill: StoredBill;
  result: BillResult;
  footer?: string;
  locale?: string;
}) {
  const money = (n: number) => formatAmount(n, bill.currency, locale);
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));

  const row = (
    label: string,
    value: string,
    opts: { bold?: boolean; muted?: boolean } = {},
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 24,
        fontSize: 32,
        lineHeight: 1.35,
        fontWeight: opts.bold ? 700 : 500,
        color: opts.muted ? C.muted : C.text,
      }}
    >
      <span>{label}</span>
      <span
        style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
      >
        {value}
      </span>
    </div>
  );

  const panel = {
    background: C.card,
    borderRadius: 40,
    padding: 40,
    display: "flex",
    flexDirection: "column",
    gap: 16,
  } as const;

  return (
    <div
      style={{
        width: CARD_WIDTH,
        boxSizing: "border-box",
        background: C.bg,
        color: C.text,
        fontFamily: font,
        padding: 48,
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      <header style={{ padding: "8px 8px 0" }}>
        <div
          style={{
            fontSize: 64,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            overflowWrap: "anywhere",
          }}
        >
          {displayTitle(bill)}
        </div>
        <div style={{ fontSize: 30, color: C.muted, marginTop: 12 }}>
          {formatBillDate(bill.date)} · {bill.currency}
        </div>
      </header>

      {result.people.map((p) => (
        <section key={p.personId} style={panel}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 24,
            }}
          >
            <span
              style={{
                fontSize: 44,
                fontWeight: 800,
                overflowWrap: "anywhere",
              }}
            >
              {name(p.personId)}
            </span>
            <span
              style={{
                fontSize: 52,
                fontWeight: 800,
                background: C.accent,
                color: C.onAccent,
                borderRadius: 999,
                padding: "6px 28px",
                whiteSpace: "nowrap",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {money(p.total)}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {p.items.map((s) => {
              const item = itemById.get(s.itemId);
              const frac = portion(s.sharedBy);
              const label = `${item?.name ?? "?"}${
                item && item.quantity > 1 ? ` ×${item.quantity}` : ""
              }${frac ? ` ${frac}` : ""}`;
              return <div key={s.itemId}>{row(label, money(s.amount))}</div>;
            })}
          </div>
          <div
            style={{
              borderTop: `2px solid ${C.line}`,
              paddingTop: 16,
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            {row(en.card.subtotal, money(p.itemsSubtotal), { muted: true })}
            {p.discount > 0 &&
              row(en.card.discount, `−${money(p.discount)}`, { muted: true })}
            {p.service > 0 &&
              row(en.card.service, money(p.service), { muted: true })}
            {p.tax > 0 && row(en.card.tax, money(p.tax), { muted: true })}
          </div>
        </section>
      ))}

      <section style={panel}>
        <div style={{ fontSize: 36, fontWeight: 800 }}>
          {en.card.billTotals}
        </div>
        {row(en.card.subtotal, money(result.subtotal), { muted: true })}
        {result.discount > 0 &&
          row(en.card.discount, `−${money(result.discount)}`, { muted: true })}
        {result.service > 0 &&
          row(en.card.service, money(result.service), { muted: true })}
        {result.tax > 0 && row(en.card.tax, money(result.tax), { muted: true })}
        <div style={{ borderTop: `2px solid ${C.line}`, paddingTop: 16 }}>
          {row(en.card.total, `${bill.currency} ${money(result.total)}`, {
            bold: true,
          })}
        </div>
      </section>

      <section style={panel}>
        <div style={{ fontSize: 36, fontWeight: 800 }}>{en.card.settle}</div>
        {result.settlement.length === 0 ? (
          <div style={{ fontSize: 32, color: C.muted }}>
            {result.issues.some((i) => i.type === "payerMismatch")
              ? en.card.notFinal
              : en.card.nobodyPays}
          </div>
        ) : (
          result.settlement.map((t, i) => (
            <div key={i}>
              {row(`${name(t.from)} → ${name(t.to)}`, money(t.amount), {
                bold: true,
              })}
            </div>
          ))
        )}
      </section>

      <footer
        style={{
          textAlign: "center",
          fontSize: 28,
          color: C.muted,
          padding: "0 8px 8px",
          overflowWrap: "anywhere",
        }}
      >
        {footer ?? en.card.footer}
      </footer>
    </div>
  );
}
