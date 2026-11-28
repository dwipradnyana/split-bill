/**
 * Animal avatars (FR-3b, design Version 3). Each person on a bill has one;
 * `tint` is the round background behind the face, `card` the person's card
 * color on the summary, image and view page. Ink #1C1530 reads on both.
 */

export type AnimalKind =
  "fox" | "bear" | "cat" | "frog" | "panda" | "bunny" | "owl" | "koala";

export const ANIMALS: readonly {
  kind: AnimalKind;
  name: string;
  tint: string;
  card: string;
}[] = [
  { kind: "fox", name: "Fox", tint: "#FFE2CC", card: "#FFB020" },
  { kind: "bear", name: "Bear", tint: "#F3E1CF", card: "#6ED3E8" },
  { kind: "cat", name: "Cat", tint: "#E8E1FF", card: "#FF9ACB" },
  { kind: "frog", name: "Frog", tint: "#D9F5DF", card: "#A7E05A" },
  { kind: "panda", name: "Panda", tint: "#EDEBF0", card: "#D7D2E3" },
  { kind: "bunny", name: "Bunny", tint: "#FFE3F0", card: "#FFC2DD" },
  { kind: "owl", name: "Owl", tint: "#DDE8FA", card: "#9CC2FF" },
  { kind: "koala", name: "Koala", tint: "#E6E8EE", card: "#C9CED9" },
];

export function isAnimal(value: unknown): value is AnimalKind {
  return ANIMALS.some((a) => a.kind === value);
}

/** The least-used animal, earliest in the list first (repeats after 8). */
export function nextAnimal(
  used: readonly (AnimalKind | undefined)[],
): AnimalKind {
  const counts = new Map<AnimalKind, number>();
  for (const kind of used)
    if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  let best = ANIMALS[0].kind;
  for (const { kind } of ANIMALS) {
    if ((counts.get(kind) ?? 0) < (counts.get(best) ?? 0)) best = kind;
  }
  return best;
}

export function animalStyle(kind: AnimalKind): { tint: string; card: string } {
  const a = ANIMALS.find((x) => x.kind === kind) ?? ANIMALS[0];
  return { tint: a.tint, card: a.card };
}

/** The animal to show for a person, falling back to their position. */
export function animalFor(
  person: { animal?: AnimalKind },
  index: number,
): AnimalKind {
  return person.animal ?? ANIMALS[index % ANIMALS.length].kind;
}
