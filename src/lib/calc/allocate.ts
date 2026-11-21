import { assertMinor, type Minor } from "../money";

const ZERO = BigInt(0);

/**
 * Splits `amount` into integer parts in proportion to `weights`, so that the
 * parts add up to exactly `amount` (FR-40). Leftover units go to the largest
 * fractional parts; ties go to the earlier index. Uses BigInt, so large
 * amounts × weights never lose precision.
 */
export function allocateProportional(
  amount: Minor,
  weights: readonly number[],
): Minor[] {
  assertMinor(amount);
  weights.forEach((w) => assertMinor(w, "weight"));
  const w = weights.reduce((acc, x) => acc + BigInt(x), ZERO);
  if (w === ZERO) {
    if (amount === 0) return weights.map(() => 0);
    throw new RangeError("Cannot allocate a non-zero amount over zero weights");
  }

  const a = BigInt(amount);
  const parts: number[] = [];
  const remainders: bigint[] = [];
  for (const weight of weights) {
    const n = a * BigInt(weight);
    parts.push(Number(n / w));
    remainders.push(n % w);
  }

  let left = amount - parts.reduce((x, y) => x + y, 0);
  const order = weights
    .map((_, i) => i)
    .sort((i, j) => {
      const d = remainders[j] - remainders[i];
      return d > ZERO ? 1 : d < ZERO ? -1 : i - j;
    });
  for (const i of order) {
    if (left === 0) break;
    parts[i] += 1;
    left -= 1;
  }
  return parts;
}

/** Splits `amount` into `count` near-equal parts; earlier parts get leftover units. */
export function allocateEven(amount: Minor, count: number): Minor[] {
  return allocateProportional(
    amount,
    Array.from({ length: count }, () => 1),
  );
}

/**
 * Like allocateProportional, but negative weights count as 0 and an amount
 * that has nowhere to go comes back as zeros (the caller reports it as
 * unallocated instead of failing).
 */
export function allocateOrZero(
  amount: Minor,
  weights: readonly number[],
): Minor[] {
  const safe = weights.map((w) => Math.max(0, w));
  if (safe.every((w) => w === 0)) return safe.map(() => 0);
  return allocateProportional(amount, safe);
}

/**
 * Splits `amount` equally among people with a positive `subtotal`, never
 * giving anyone more than their `room`. What a capped person can't take is
 * spread across the others in proportion to their subtotals (decision 13).
 * Returns the parts plus anything that could not be placed at all.
 */
export function allocateEqualCapped(
  amount: Minor,
  subtotals: readonly number[],
  room: readonly number[],
): { parts: Minor[]; unplaced: Minor } {
  const parts = subtotals.map(() => 0);
  const eligible = subtotals.flatMap((s, i) =>
    s > 0 && room[i] > 0 ? [i] : [],
  );
  if (eligible.length === 0) return { parts, unplaced: amount };

  let excess = 0;
  allocateEven(amount, eligible.length).forEach((share, k) => {
    const i = eligible[k];
    parts[i] = Math.min(share, room[i]);
    excess += share - parts[i];
  });

  while (excess > 0) {
    const open = eligible.filter((i) => parts[i] < room[i]);
    if (open.length === 0) break;
    const extra = allocateProportional(
      excess,
      open.map((i) => subtotals[i]),
    );
    excess = 0;
    extra.forEach((x, k) => {
      const i = open[k];
      const take = Math.min(x, room[i] - parts[i]);
      parts[i] += take;
      excess += x - take;
    });
  }
  return { parts, unplaced: excess };
}

/** `basisPoints` of `base`, rounded half up to a whole minor unit. */
export function percentOf(base: Minor, basisPoints: number): Minor {
  assertMinor(base, "base");
  assertMinor(basisPoints, "basisPoints");
  const half = BigInt(5000);
  return Number((BigInt(base) * BigInt(basisPoints) + half) / BigInt(10000));
}
