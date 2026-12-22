import { payersText, payText } from "@/components/bill/notes";
import { breakdown, rewardFor } from "@/components/bill/PersonCard";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  displayTitle,
  formatBillDate,
  looksOf,
  type StoredBill,
} from "@/lib/bill";
import type { BillResult, Item } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { CREAM, HUES, INK, LINE } from "@/lib/theme";

/** Width of the generated image in px (FR-21). */
export const CARD_WIDTH = 1080;

const WHITE = "#FFFFFF";
const display = "var(--font-fredoka), system-ui, sans-serif";
const body = "var(--font-nunito), system-ui, sans-serif";

const column = (gap: number) =>
  ({ display: "flex", flexDirection: "column", gap }) as const;
const panel = {
  background: WHITE,
  border: `5px solid ${LINE}`,
  borderRadius: 56,
  padding: "28px 34px",
};

/**
 * The shareable bill card (FR-21, FR-22). Rendered off-screen and turned
 * into a PNG. Always light, so it reads well in chat (NFR-5), and inline
 * styles only, so it never depends on the screen's colors. Text never
 * shrinks; long bills just get taller (FR-25). No payment details (FR-23).
 */
export function BillCard({
  bill,
  result,
  footer,
  locale,
}: {
  bill: StoredBill;
  result: BillResult;
  /** The bill link, when there is one. */
  footer?: string;
  locale?: string;
}) {
  const { settlement } = result;
  const money = (n: number) => formatAmount(n, bill.currency, locale);
  const withCode = (n: number) => `${bill.currency} ${money(n)}`;
  const name = (id: string) =>
    bill.people.find((p) => p.id === id)?.name ?? "?";
  const look = looksOf(bill.people);
  const itemById = new Map<string, Item>(bill.items.map((i) => [i.id, i]));
  const paymentsOff = result.issues.some((i) => i.type === "payerMismatch");
  const receiptOff = result.issues.some((i) => i.type === "receiptMismatch");
  const held = paymentsOff || receiptOff;
  const paid = held ? undefined : bill.paid;
  const payers = result.people
    .filter((p) => p.paid > 0)
    .map((p) => ({ personId: p.personId, amount: p.paid }));

  const row = (label: string, value: string, strong = false) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 28,
        fontSize: 38,
        lineHeight: 1.4,
        fontWeight: strong ? 700 : 500,
      }}
    >
      <span style={{ overflowWrap: "anywhere", minWidth: 0 }}>{label}</span>
      <span style={{ whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );

  return (
    <div
      style={{
        ...column(32),
        width: CARD_WIDTH,
        boxSizing: "border-box",
        background: CREAM,
        color: INK,
        fontFamily: body,
        fontVariantNumeric: "tabular-nums",
        paddingBottom: 44,
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
          padding: "52px 56px 44px",
          background: HUES.ocean.light,
          color: WHITE,
        }}
      >
        <div style={{ ...column(10), minWidth: 0 }}>
          <div
            style={{
              fontFamily: display,
              fontSize: 78,
              fontWeight: 600,
              lineHeight: 1.12,
              overflowWrap: "anywhere",
            }}
          >
            {displayTitle(bill)}
          </div>
          <div style={{ fontFamily: display, fontSize: 60, fontWeight: 600 }}>
            {withCode(result.total)}
          </div>
          <div
            style={{ fontSize: 38, fontWeight: 500, overflowWrap: "anywhere" }}
          >
            {fill(en.view.meta, {
              date: formatBillDate(bill.date),
              who: payersText(payers, name, bill.people.length, held),
            })}
          </div>
        </div>
        <BillToucan pose={held ? "think" : "party"} size={250} />
      </header>

      <div style={{ ...column(24), padding: "0 44px" }}>
        {held && (
          <div
            style={{
              background: "#FFEBC2",
              color: "#7A4A00",
              borderRadius: 34,
              padding: "24px 34px",
              fontSize: 38,
              fontWeight: 600,
            }}
          >
            {paymentsOff ? en.card.notFinal : en.card.receiptOff}
          </div>
        )}
        {result.people.map((p) => (
          <section key={p.personId} style={{ ...panel, ...column(20) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
              <Critter
                {...look(p.personId)}
                reward={rewardFor(p, settlement, paid)}
                size={122}
              />
              <div style={{ ...column(2), flex: 1, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 46,
                    fontWeight: 700,
                    lineHeight: 1.3,
                    overflowWrap: "anywhere",
                  }}
                >
                  {name(p.personId)}
                </span>
                <span
                  style={{
                    fontSize: 38,
                    fontWeight: 500,
                    overflowWrap: "anywhere",
                  }}
                >
                  {paymentsOff
                    ? en.summary.soFar
                    : payText(p, {
                        settlement,
                        paid,
                        name,
                        money,
                        voice: "they",
                      })}
                </span>
              </div>
              <span
                style={{
                  fontFamily: display,
                  fontSize: 52,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
              >
                {money(p.total)}
              </span>
            </div>
            <div style={column(4)}>
              {breakdown(p, itemById, money).map((l, i) => (
                <div key={i}>{row(l.label, l.amount)}</div>
              ))}
            </div>
          </section>
        ))}

        <section style={{ ...panel, ...column(4) }}>
          {row(en.card.subtotal, money(result.subtotal))}
          {result.discount > 0 &&
            row(en.card.discount, `−${money(result.discount)}`)}
          {result.service > 0 && row(en.card.service, money(result.service))}
          {result.tax > 0 && row(en.card.tax, money(result.tax))}
          {row(en.card.total, withCode(result.total), true)}
        </section>
      </div>

      <footer
        style={{
          padding: "0 56px",
          fontSize: 33,
          fontWeight: 500,
          textAlign: "center",
          overflowWrap: "anywhere",
        }}
      >
        {footer ? fill(en.card.details, { link: footer }) : en.card.footer}
      </footer>
    </div>
  );
}
