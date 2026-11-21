import type { Transfer } from "./types";

export interface Balance {
  personId: string;
  /** paid − owed. Must add up to 0 across everyone. */
  balance: number;
}

interface Open {
  personId: string;
  amount: number;
  order: number;
}

/**
 * Who pays whom (FR-20). Greedy: the largest debtor pays the largest creditor
 * until everyone is square. This takes at most n − 1 transfers and is
 * optimal for the usual "one or two people paid" bill.
 *
 * Ties go to the person listed first. Transfers are returned ordered by payer,
 * then receiver, in list order, so the output reads naturally.
 */
export function settle(balances: readonly Balance[]): Transfer[] {
  const sum = balances.reduce((a, b) => a + b.balance, 0);
  if (sum !== 0) {
    throw new RangeError(`Balances must add up to 0, got ${sum}`);
  }

  const creditors: Open[] = [];
  const debtors: Open[] = [];
  balances.forEach(({ personId, balance }, order) => {
    if (balance > 0) creditors.push({ personId, amount: balance, order });
    if (balance < 0) debtors.push({ personId, amount: -balance, order });
  });

  const byAmount = (a: Open, b: Open) =>
    b.amount - a.amount || a.order - b.order;
  const transfers: (Transfer & { fromOrder: number; toOrder: number })[] = [];

  while (debtors.length > 0) {
    creditors.sort(byAmount);
    debtors.sort(byAmount);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.amount, d.amount);
    transfers.push({
      from: d.personId,
      to: c.personId,
      amount,
      fromOrder: d.order,
      toOrder: c.order,
    });
    c.amount -= amount;
    d.amount -= amount;
    if (c.amount === 0) creditors.shift();
    if (d.amount === 0) debtors.shift();
  }

  return transfers
    .sort((a, b) => a.fromOrder - b.fromOrder || a.toOrder - b.toOrder)
    .map(({ from, to, amount }) => ({ from, to, amount }));
}
