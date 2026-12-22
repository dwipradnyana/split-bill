import type { Bill, Payer } from "../calc";
import { minorDigits } from "../money";
import type { PublishedInfo } from "../publish/types";
import {
  isAnimal,
  nextAnimal,
  type AnimalKind,
  type Look,
  type Wear,
} from "./animals";
import { nameKey, normalizeName } from "./names";
import type { PaidMark, PaymentMethod } from "./payment";

/**
 * Who paid. "single" means one person paid the whole total, whatever it ends
 * up being (FR-17 default); personId null = the first person on the bill.
 */
export type Payment =
  | { kind: "single"; personId: string | null }
  | { kind: "split"; payers: Payer[] };

/** A bill as saved on the device (FR-35, FR-37). */
export interface StoredBill extends Omit<Bill, "payers"> {
  payment: Payment;
  /** Set once the bill has a view link (FR-36, FR-38). Never copied to the server. */
  published?: PublishedInfo;
  /** Set when the bill came from a receipt scan, for the Setup notice (FR-47). Never published. */
  fromReceipt?: { items: number };
  /** Payment details per person id (payment-info design). */
  payTo?: Record<string, PaymentMethod[]>;
  /** Settlement transfers the owner marked as paid. */
  paid?: PaidMark[];
  createdAt: number;
  updatedAt: number;
}

export type NameResult =
  { ok: true; bill: StoredBill } | { ok: false; reason: "empty" | "duplicate" };

/** "20 Nov 2026" from "2026-11-20". */
export function formatBillDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.UTC(y, m - 1, d));
}

/** Local calendar date as YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "22 Mar 2027" for a moment in time, in this phone's time zone. */
export function formatDay(ms: number): string {
  const d = new Date(ms);
  return formatBillDate(
    toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate())),
  );
}

/** The title to show: what the owner typed, or "Bill <date>" (FR-1). */
export function displayTitle(bill: Pick<StoredBill, "title" | "date">): string {
  return normalizeName(bill.title) || `Bill ${formatBillDate(bill.date)}`;
}

export function createBill(input: {
  id: string;
  now: number;
  date: string;
  currency: string;
}): StoredBill {
  minorDigits(input.currency);
  return {
    id: input.id,
    title: "",
    date: input.date,
    currency: input.currency,
    people: [],
    items: [],
    charges: [],
    discounts: [],
    payment: { kind: "single", personId: null },
    taxOnSubtotalOnly: false,
    receiptTotal: null,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

/** Copy of a bill under a new id (FR-36). */
export function duplicateBill(
  bill: StoredBill,
  id: string,
  now: number,
): StoredBill {
  const copy = structuredClone(bill);
  // A copy is a new bill: it doesn't own the original's link.
  delete copy.published;
  // Nobody has paid the copy yet.
  delete copy.paid;
  return {
    ...copy,
    id,
    title: `${displayTitle(bill)} (copy)`,
    createdAt: now,
    updatedAt: now,
  };
}

function isTaken(bill: StoredBill, name: string, exceptId?: string): boolean {
  const key = nameKey(name);
  return bill.people.some((p) => p.id !== exceptId && nameKey(p.name) === key);
}

/** Adds a person; names are unique within a bill (FR-3, decision 4). */
export function addPerson(
  bill: StoredBill,
  rawName: string,
  id: string,
  animal?: AnimalKind,
  wear?: Wear,
): NameResult {
  const name = normalizeName(rawName);
  if (!name) return { ok: false, reason: "empty" };
  if (isTaken(bill, name)) return { ok: false, reason: "duplicate" };
  const kind = animal ?? nextAnimal(bill.people.map((p) => p.animal));
  return {
    ok: true,
    bill: {
      ...bill,
      people: [
        ...bill.people,
        { id, name, animal: kind, ...(wear ? { wear } : {}) },
      ],
    },
  };
}

/** Changes a person's animal and what it wears (FR-3b). */
export function setPersonLook(
  bill: StoredBill,
  personId: string,
  look: Look,
): StoredBill {
  return {
    ...bill,
    people: bill.people.map((p) => {
      if (p.id !== personId) return p;
      const next = { ...p, animal: look.kind, wear: look.wear };
      if (!look.wear) delete next.wear;
      return next;
    }),
  };
}

/**
 * Gives an animal to everyone saved before animals existed (or with an
 * unknown one). Returns the same bill when nothing changes.
 */
export function ensureAnimals(bill: StoredBill): StoredBill {
  if (bill.people.every((p) => isAnimal(p.animal))) return bill;
  const used: AnimalKind[] = bill.people.map((p) => p.animal).filter(isAnimal);
  const people = bill.people.map((p) => {
    if (isAnimal(p.animal)) return p;
    const animal = nextAnimal(used);
    used.push(animal);
    return { ...p, animal };
  });
  return { ...bill, people };
}

export function renamePerson(
  bill: StoredBill,
  personId: string,
  rawName: string,
): NameResult {
  const name = normalizeName(rawName);
  if (!name) return { ok: false, reason: "empty" };
  if (isTaken(bill, name, personId)) return { ok: false, reason: "duplicate" };
  return {
    ok: true,
    bill: {
      ...bill,
      people: bill.people.map((p) => (p.id === personId ? { ...p, name } : p)),
    },
  };
}

/** How many items a person is assigned to, for the remove confirmation. */
export function assignmentCount(bill: StoredBill, personId: string): number {
  return bill.items.filter((i) => i.assignedTo.includes(personId)).length;
}

/** Removes a person and unassigns them everywhere (FR-3). */
export function removePerson(bill: StoredBill, personId: string): StoredBill {
  const payment: Payment =
    bill.payment.kind === "single"
      ? {
          kind: "single",
          personId:
            bill.payment.personId === personId ? null : bill.payment.personId,
        }
      : {
          kind: "split",
          payers: bill.payment.payers.filter((p) => p.personId !== personId),
        };
  const next: StoredBill = {
    ...bill,
    people: bill.people.filter((p) => p.id !== personId),
    items: bill.items.map((i) => ({
      ...i,
      assignedTo: i.assignedTo.filter((id) => id !== personId),
    })),
    payment,
  };
  if (next.payTo) {
    const payTo = { ...next.payTo };
    delete payTo[personId];
    if (Object.keys(payTo).length > 0) next.payTo = payTo;
    else delete next.payTo;
  }
  if (next.paid) {
    const paid = next.paid.filter(
      (m) => m.from !== personId && m.to !== personId,
    );
    if (paid.length > 0) next.paid = paid;
    else delete next.paid;
  }
  return next;
}

/**
 * Switches currency, keeping the numbers people typed: IDR 50.000 becomes
 * USD 50,000.00, not USD 500.00. Going to fewer decimals rounds half up.
 */
export function changeCurrency(bill: StoredBill, currency: string): StoredBill {
  const shift = minorDigits(currency) - minorDigits(bill.currency);
  const scale = (n: number) => {
    const factor = BigInt(10 ** Math.abs(shift));
    const result =
      shift >= 0
        ? BigInt(n) * factor
        : (BigInt(n) + factor / BigInt(2)) / factor;
    if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError("Amount too large for this currency");
    }
    return Number(result);
  };
  const value = <T extends { value: Bill["charges"][number]["value"] }>(
    x: T,
  ): T =>
    x.value.kind === "fixed"
      ? { ...x, value: { ...x.value, amount: scale(x.value.amount) } }
      : x;
  return {
    ...bill,
    currency,
    items: bill.items.map((i) => ({ ...i, unitPrice: scale(i.unitPrice) })),
    charges: bill.charges.map(value),
    discounts: bill.discounts.map(value),
    payment:
      bill.payment.kind === "split"
        ? {
            kind: "split",
            payers: bill.payment.payers.map((p) => ({
              ...p,
              amount: scale(p.amount),
            })),
          }
        : bill.payment,
    receiptTotal:
      bill.receiptTotal == null ? bill.receiptTotal : scale(bill.receiptTotal),
  };
}
