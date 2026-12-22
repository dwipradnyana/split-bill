/**
 * Animal avatars (FR-3b, design "Blue to berry"). Each person on a bill has
 * one; `tint` is the person's color and sits only behind their face or on
 * their chair. Cards look the same for everyone.
 */

export type AnimalKind =
  | "fox"
  | "bear"
  | "cat"
  | "frog"
  | "panda"
  | "bunny"
  | "owl"
  | "koala"
  | "tiger"
  | "penguin"
  | "pig"
  | "chick"
  | "monkey"
  | "elephant"
  | "capybara"
  | "axolotl";

/** In the order new people get them. */
export const ANIMALS: readonly {
  kind: AnimalKind;
  name: string;
  tint: string;
}[] = [
  { kind: "fox", name: "Fox", tint: "#FFB07C" },
  { kind: "bear", name: "Bear", tint: "#E8C48F" },
  { kind: "cat", name: "Cat", tint: "#D3C4FF" },
  { kind: "frog", name: "Frog", tint: "#BFE3F7" },
  { kind: "panda", name: "Panda", tint: "#E6E3EE" },
  { kind: "bunny", name: "Bunny", tint: "#FFC9E0" },
  { kind: "owl", name: "Owl", tint: "#7DB9F7" },
  { kind: "koala", name: "Koala", tint: "#AEBBCB" },
  { kind: "tiger", name: "Tiger", tint: "#FFD466" },
  { kind: "penguin", name: "Penguin", tint: "#9FB2F5" },
  { kind: "pig", name: "Pig", tint: "#FFA3B4" },
  { kind: "chick", name: "Chick", tint: "#FFF08F" },
  { kind: "monkey", name: "Monkey", tint: "#D9A583" },
  { kind: "elephant", name: "Elephant", tint: "#93DDEE" },
  { kind: "capybara", name: "Capybara", tint: "#E9D6B8" },
  { kind: "axolotl", name: "Axolotl", tint: "#F3AEEB" },
];

/** Something to wear, picked by the owner. */
export type Wear = "glasses" | "bow" | "cap" | "flower" | "phones" | "orange";

export const WEARS: readonly { kind: Wear; name: string }[] = [
  { kind: "glasses", name: "Glasses" },
  { kind: "bow", name: "Bow" },
  { kind: "cap", name: "Cap" },
  { kind: "flower", name: "Flower" },
  { kind: "phones", name: "Headphones" },
  { kind: "orange", name: "Orange" },
];

/** Given by the app: crown = paid the bill, party = paid their share back. */
export type Reward = "crown" | "party";

/** How a person is drawn. */
export interface Look {
  kind: AnimalKind;
  wear?: Wear;
}

export function isAnimal(value: unknown): value is AnimalKind {
  return ANIMALS.some((a) => a.kind === value);
}

export function isWear(value: unknown): value is Wear {
  return WEARS.some((w) => w.kind === value);
}

/** The least-used animal, earliest in the list first (repeats after 16). */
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

export function animalTint(kind: AnimalKind): string {
  return (ANIMALS.find((x) => x.kind === kind) ?? ANIMALS[0]).tint;
}

/** The animal to show for a person, falling back to their position. */
export function animalFor(
  person: { animal?: AnimalKind },
  index: number,
): AnimalKind {
  return person.animal ?? ANIMALS[index % ANIMALS.length].kind;
}

/** The animal and the thing they wear, ready to draw. */
export function lookFor(
  person: { animal?: AnimalKind; wear?: Wear },
  index: number,
): Look {
  const kind = animalFor(person, index);
  return isWear(person.wear) ? { kind, wear: person.wear } : { kind };
}

/** A look for everyone on a bill, by person id. */
export function looksOf(
  people: readonly { id: string; animal?: AnimalKind; wear?: Wear }[],
): (id: string) => Look {
  const looks = new Map(people.map((p, i) => [p.id, lookFor(p, i)]));
  return (id) => looks.get(id) ?? { kind: ANIMALS[0].kind };
}

/**
 * What ends up on the head: a crown or party hat takes the place of anything
 * worn there, while glasses stay on.
 */
export function worn(
  wear: Wear | undefined,
  reward?: Reward,
): readonly (Wear | Reward)[] {
  if (!reward) return wear ? [wear] : [];
  return wear === "glasses" ? ["glasses", reward] : [reward];
}

/** "Surprise me": another random animal and thing to wear. */
export function randomLook(
  current: Look,
  random: () => number = Math.random,
): Look {
  const pick = <T>(list: readonly T[]) =>
    list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const { kind } = pick(ANIMALS.filter((a) => a.kind !== current.kind));
  const wear = pick([undefined, ...WEARS.map((w) => w.kind)]);
  return wear ? { kind, wear } : { kind };
}
