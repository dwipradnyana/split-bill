import { en } from "@/i18n/en";
import { fill, people as peopleText } from "@/i18n/fill";
import { isPaid, settledAmount } from "@/lib/bill/paid";
import type { PaidMark } from "@/lib/bill/payment";
import type { Payer, PersonResult, Transfer } from "@/lib/calc";

/** The one line under a person's name, for the owner, the link and the image. */

type Money = (n: number) => string;

const list = (names: string[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(names);

/**
 * "Gets back …", "Owes …" (FR-19). `settled` is how much of the person's
 * transfers is marked paid: it lowers what is left, down to "All settled".
 */
export function balanceText(
  person: PersonResult,
  money: Money,
  settled = 0,
): string {
  const t = en.summary;
  const left = Math.abs(person.balance) - settled;
  const amount = money(left);
  if (person.balance === 0) return t.allSquare;
  if (left <= 0) return t.allSettled;
  if (person.balance > 0)
    return fill(settled > 0 ? t.stillGets : t.getsBack, { amount });
  if (settled > 0) return fill(t.stillOwes, { amount });
  return fill(person.paid > 0 ? t.owesMore : t.owesAmount, { amount });
}

/** While payments don't add up, only what someone paid is certain. */
export function paidSoFarText(person: PersonResult, money: Money): string {
  return person.paid > 0
    ? fill(en.summary.paidAmount, { paid: money(person.paid) })
    : en.summary.notPaid;
}

/**
 * What friends read: "Pay Ayu" on the link ("you"), "Pays Ayu" on the image.
 * The amount is added whenever it isn't simply the share shown beside it, so
 * who pays whom is always complete (FR-20, FR-22).
 */
export function payText(
  person: PersonResult,
  opts: {
    settlement: readonly Transfer[];
    paid?: readonly PaidMark[];
    name: (id: string) => string;
    money: Money;
    voice: "you" | "they";
  },
): string {
  const t = en.summary;
  const { settlement, paid, name, money, voice } = opts;
  const out = settlement.filter((x) => x.from === person.personId);
  const open = out.filter((x) => !isPaid(paid, x));
  if (open.length > 0) {
    const plain = out.length === 1 && open[0].amount === person.total;
    const to = open.map((x) =>
      plain ? name(x.to) : `${name(x.to)} ${money(x.amount)}`,
    );
    return fill(voice === "you" ? t.payTo : t.paysTo, { list: list(to) });
  }
  if (out.length > 0)
    return fill(t.paidTo, { list: list(out.map((x) => name(x.to))) });
  const settled = settledAmount(paid, settlement, person.personId);
  return balanceText(person, money, settled);
}

/** "Ayu paid", "Ayu and Budi paid", or "4 people" while it isn't final. */
export function payersText(
  payers: readonly Payer[],
  name: (id: string) => string,
  peopleCount: number,
  held: boolean,
): string {
  const names = payers.filter((p) => p.amount > 0).map((p) => name(p.personId));
  if (held || names.length === 0) return peopleText(peopleCount);
  return names.length > 2
    ? fill(en.view.manyPaid, { n: names.length })
    : fill(en.view.onePaid, { name: list(names) });
}
