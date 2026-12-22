import { calculateBill, type Bill, type Payer } from "../calc";
import { isCurrencyCode } from "../money";
import { isAnimal, isWear } from "../bill/animals";
import type { StoredBill } from "../bill/model";
import { cleanMethods, MAX_METHODS } from "../bill/payment";
import type { Snapshot } from "./types";

/** Limits that keep one published bill small (NFR-10, security review). */
export const LIMITS = {
  people: 50,
  items: 300,
  adjustments: 20,
  payers: 50,
  text: 100,
  /** Largest request body we accept, in bytes. */
  bodyBytes: 100_000,
} as const;

/** The owner's bill as a read-only snapshot. A single payer pays the full total. */
export function toSnapshot(bill: StoredBill): Snapshot {
  const { payment } = bill;
  let payers: Payer[];
  if (payment.kind === "split") {
    payers = payment.payers;
  } else {
    const payerId = payment.personId ?? bill.people[0]?.id;
    const draft = calculateBill({ ...asBill(bill), payers: [] });
    payers = payerId ? [{ personId: payerId, amount: draft.total }] : [];
  }
  const settlement = calculateBill({ ...asBill(bill), payers }).settlement;
  const receivers = new Set(settlement.map((t) => t.to));
  const payTo = bill.people
    .filter((p) => receivers.has(p.id))
    .map((p) => ({
      personId: p.id,
      methods: cleanMethods(bill.payTo?.[p.id] ?? []),
    }))
    .filter((e) => e.methods.length > 0);
  const paid = (bill.paid ?? [])
    .filter((m) =>
      settlement.some(
        (t) => t.from === m.from && t.to === m.to && t.amount === m.amount,
      ),
    )
    .map((m) => ({ from: m.from, to: m.to, amount: m.amount }));
  return {
    ...(payTo.length > 0 ? { payTo } : {}),
    ...(paid.length > 0 ? { paid } : {}),
    ...(bill.receiptTotal != null ? { receiptTotal: bill.receiptTotal } : {}),
    title: bill.title,
    date: bill.date,
    currency: bill.currency,
    people: bill.people.map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.animal ? { animal: p.animal } : {}),
      ...(p.wear ? { wear: p.wear } : {}),
    })),
    items: bill.items.map((i) => ({
      id: i.id,
      name: i.name,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      assignedTo: [...i.assignedTo],
    })),
    charges: bill.charges.map((c) => ({ ...c, value: { ...c.value } })),
    discounts: bill.discounts.map((d) => ({ ...d, value: { ...d.value } })),
    payers: payers.map((p) => ({ ...p })),
    taxOnSubtotalOnly: bill.taxOnSubtotalOnly,
  };
}

function asBill(bill: StoredBill): Bill {
  return {
    id: bill.id,
    title: bill.title,
    date: bill.date,
    currency: bill.currency,
    people: bill.people,
    items: bill.items,
    charges: bill.charges,
    discounts: bill.discounts,
    payers: [],
    taxOnSubtotalOnly: bill.taxOnSubtotalOnly,
    receiptTotal: null,
  };
}

/** A calc-engine bill for rendering a snapshot (the slug stands in as id). */
export function snapshotToBill(snapshot: Snapshot, id: string): Bill {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { payTo, paid, receiptTotal, ...rest } = snapshot;
  return { id, ...rest, receiptTotal: receiptTotal ?? null };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number = LIMITS.text): v is string =>
  typeof v === "string" && v.length <= max;
const isMoney = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isList = (v: unknown, max: number): v is unknown[] =>
  Array.isArray(v) && v.length <= max;

function validValue(v: unknown): boolean {
  if (!isObj(v)) return false;
  if (v.kind === "percent") {
    return (
      typeof v.basisPoints === "number" &&
      Number.isInteger(v.basisPoints) &&
      v.basisPoints >= 0 &&
      v.basisPoints <= 10_000
    );
  }
  return v.kind === "fixed" && isMoney(v.amount);
}

/**
 * Checks untrusted input and returns a clean snapshot, or null. Copies only
 * known fields, so nothing extra can be stored. The bill must also be one the
 * calc engine accepts (known people ids, safe integers).
 */
export function parseSnapshot(input: unknown): Snapshot | null {
  if (!isObj(input)) return null;
  const { title, date, currency } = input;
  if (!isStr(title) || typeof date !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (typeof currency !== "string" || !isCurrencyCode(currency)) return null;
  if (typeof input.taxOnSubtotalOnly !== "boolean") return null;
  if (
    !isList(input.people, LIMITS.people) ||
    !isList(input.items, LIMITS.items) ||
    !isList(input.charges, LIMITS.adjustments) ||
    !isList(input.discounts, LIMITS.adjustments) ||
    !isList(input.payers, LIMITS.payers)
  ) {
    return null;
  }

  const people: Snapshot["people"] = [];
  for (const p of input.people) {
    if (!isObj(p) || !isStr(p.id, 64) || !isStr(p.name)) return null;
    people.push({
      id: p.id,
      name: p.name,
      ...(isAnimal(p.animal) ? { animal: p.animal } : {}),
      ...(isWear(p.wear) ? { wear: p.wear } : {}),
    });
  }

  const items: Snapshot["items"] = [];
  for (const i of input.items) {
    if (
      !isObj(i) ||
      !isStr(i.id, 64) ||
      !isStr(i.name) ||
      !isMoney(i.unitPrice) ||
      !Number.isSafeInteger(i.quantity) ||
      (i.quantity as number) < 1 ||
      !isList(i.assignedTo, LIMITS.people) ||
      !i.assignedTo.every((x) => typeof x === "string")
    ) {
      return null;
    }
    items.push({
      id: i.id,
      name: i.name,
      unitPrice: i.unitPrice,
      quantity: i.quantity as number,
      assignedTo: [...(i.assignedTo as string[])],
    });
  }

  const charges: Snapshot["charges"] = [];
  for (const c of input.charges) {
    if (
      !isObj(c) ||
      !isStr(c.id, 64) ||
      (c.type !== "service" && c.type !== "tax") ||
      (c.label !== undefined && !isStr(c.label)) ||
      !validValue(c.value)
    ) {
      return null;
    }
    charges.push({
      id: c.id,
      type: c.type,
      ...(c.label !== undefined ? { label: c.label } : {}),
      value: c.value as Snapshot["charges"][number]["value"],
    });
  }

  const discounts: Snapshot["discounts"] = [];
  for (const d of input.discounts) {
    if (
      !isObj(d) ||
      !isStr(d.id, 64) ||
      (d.label !== undefined && !isStr(d.label)) ||
      !validValue(d.value) ||
      (d.split !== undefined &&
        d.split !== "equal" &&
        d.split !== "proportional")
    ) {
      return null;
    }
    discounts.push({
      id: d.id,
      ...(d.label !== undefined ? { label: d.label } : {}),
      value: d.value as Snapshot["discounts"][number]["value"],
      ...(d.split !== undefined ? { split: d.split } : {}),
    });
  }

  const payers: Snapshot["payers"] = [];
  for (const p of input.payers) {
    if (!isObj(p) || !isStr(p.personId, 64) || !isMoney(p.amount)) return null;
    payers.push({ personId: p.personId, amount: p.amount });
  }

  const ids = new Set(people.map((p) => p.id));

  let payTo: Snapshot["payTo"];
  if (input.payTo !== undefined) {
    if (!isList(input.payTo, LIMITS.people)) return null;
    payTo = [];
    const seen = new Set<string>();
    for (const e of input.payTo) {
      if (!isObj(e) || typeof e.personId !== "string" || !ids.has(e.personId))
        return null;
      if (seen.has(e.personId)) return null;
      seen.add(e.personId);
      if (!isList(e.methods, MAX_METHODS) || e.methods.length === 0)
        return null;
      const methods = cleanMethods(e.methods);
      if (methods.length !== e.methods.length) return null;
      payTo.push({ personId: e.personId, methods });
    }
  }

  let paid: Snapshot["paid"];
  if (input.paid !== undefined) {
    if (!isList(input.paid, LIMITS.payers)) return null;
    paid = [];
    for (const m of input.paid) {
      if (
        !isObj(m) ||
        typeof m.from !== "string" ||
        typeof m.to !== "string" ||
        !ids.has(m.from) ||
        !ids.has(m.to) ||
        !isMoney(m.amount)
      ) {
        return null;
      }
      paid.push({ from: m.from, to: m.to, amount: m.amount });
    }
  }

  const { receiptTotal } = input;
  if (receiptTotal !== undefined && !isMoney(receiptTotal)) return null;

  const snapshot: Snapshot = {
    ...(payTo && payTo.length > 0 ? { payTo } : {}),
    ...(paid && paid.length > 0 ? { paid } : {}),
    ...(receiptTotal !== undefined ? { receiptTotal } : {}),
    title,
    date,
    currency,
    people,
    items,
    charges,
    discounts,
    payers,
    taxOnSubtotalOnly: input.taxOnSubtotalOnly,
  };

  // The engine throws on malformed bills (unknown ids, duplicates).
  try {
    calculateBill(snapshotToBill(snapshot, "check"));
  } catch {
    return null;
  }
  return snapshot;
}
