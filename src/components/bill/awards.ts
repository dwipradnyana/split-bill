import type { Item, Person } from "@/lib/calc";

/** Count distinct lines, never prices. Include everyone tied for first. */
export function tableAwards(people: readonly Person[], items: readonly Item[]) {
  const shared = new Map<string, number>();
  const dishes = new Map<string, number>();
  for (const item of items) {
    for (const id of item.assignedTo) {
      dishes.set(id, (dishes.get(id) ?? 0) + 1);
      if (item.assignedTo.length > 1) shared.set(id, (shared.get(id) ?? 0) + 1);
    }
  }
  function leaders(scores: Map<string, number>, minimum: number) {
    const best = Math.max(0, ...scores.values());
    return best < minimum
      ? []
      : people.filter((p) => scores.get(p.id) === best);
  }
  return { sharing: leaders(shared, 1), sampler: leaders(dishes, 2) };
}
