import { describe, expect, it } from "vitest";
import { contrast } from "../theme";
import {
  addPerson,
  ANIMALS,
  animalTint,
  createBill,
  ensureAnimals,
  isAnimal,
  nextAnimal,
  findFriend,
  isWear,
  lookFor,
  looksOf,
  randomLook,
  recordFriend,
  setPersonLook,
  WEARS,
  worn,
  type StoredBill,
} from ".";

const base = () =>
  createBill({ id: "b1", now: 1000, date: "2026-11-20", currency: "IDR" });

function add(
  bill: StoredBill,
  name: string,
  animal?: Parameters<typeof addPerson>[3],
) {
  const r = addPerson(bill, name, name.toLowerCase(), animal);
  if (!r.ok) throw new Error(r.reason);
  return r.bill;
}

describe("animals (FR-3b)", () => {
  it("lists the 16 animals in order", () => {
    expect(ANIMALS.map((a) => a.kind)).toEqual([
      "fox",
      "bear",
      "cat",
      "frog",
      "panda",
      "bunny",
      "owl",
      "koala",
      "tiger",
      "penguin",
      "pig",
      "chick",
      "monkey",
      "elephant",
      "capybara",
      "axolotl",
    ]);
  });

  it("picks the first unused animal", () => {
    expect(nextAnimal([])).toBe("fox");
    expect(nextAnimal(["fox", "cat"])).toBe("bear");
    expect(nextAnimal([undefined, "fox"])).toBe("bear");
  });

  it("repeats in order after all 16 are used", () => {
    const all = ANIMALS.map((a) => a.kind);
    expect(nextAnimal(all)).toBe("fox");
    expect(nextAnimal([...all, "fox"])).toBe("bear");
  });

  it("ink #1C1530 reads on every tint", () => {
    for (const a of ANIMALS) {
      expect(contrast("#1C1530", a.tint)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("knows its own kinds only", () => {
    expect(isAnimal("owl")).toBe(true);
    expect(isAnimal("dragon")).toBe(false);
    expect(isAnimal(3)).toBe(false);
    expect(animalTint("fox")).toBe("#FFB07C");
    expect(new Set(ANIMALS.map((a) => a.tint)).size).toBe(16);
  });

  it("gives new people the next animal, or the one chosen", () => {
    const bill = add(add(add(base(), "Ayu"), "Budi"), "Citra", "owl");
    expect(bill.people.map((p) => p.animal)).toEqual(["fox", "bear", "owl"]);
  });

  it("changes a person's animal and what it wears", () => {
    const bill = setPersonLook(add(base(), "Ayu"), "ayu", {
      kind: "koala",
      wear: "cap",
    });
    expect(bill.people[0]).toEqual({
      id: "ayu",
      name: "Ayu",
      animal: "koala",
      wear: "cap",
    });
    const plain = setPersonLook(bill, "ayu", { kind: "koala" });
    expect(plain.people[0]).toEqual({
      id: "ayu",
      name: "Ayu",
      animal: "koala",
    });
  });

  it("fills in animals for bills saved before they existed", () => {
    const old: StoredBill = {
      ...base(),
      people: [
        { id: "a", name: "Ayu" },
        { id: "b", name: "Budi", animal: "fox" },
        { id: "c", name: "Citra" },
      ],
    };
    expect(ensureAnimals(old).people.map((p) => p.animal)).toEqual([
      "bear",
      "fox",
      "cat",
    ]);
    const done = add(base(), "Ayu");
    expect(ensureAnimals(done)).toBe(done);
  });

  it("saved friends keep their animal unless a new one is given", () => {
    const friends = [
      {
        id: "1",
        name: "Ayu",
        uses: 1,
        lastUsed: 1,
        animal: "cat" as const,
        wear: "bow" as const,
      },
    ];
    const kept = recordFriend(friends, "Ayu", 9, () => "x");
    expect(kept).toMatchObject({ animal: "cat", wear: "bow", uses: 2 });
    const changed = recordFriend(friends, "Ayu", 9, () => "x", { kind: "owl" });
    expect(changed?.animal).toBe("owl");
    expect(changed).not.toHaveProperty("wear");
    const added = recordFriend([], "Budi", 9, () => "x", {
      kind: "frog",
      wear: "cap",
    });
    expect(added).toMatchObject({ animal: "frog", wear: "cap", uses: 1 });
  });
});

describe("animalFor", () => {
  it("uses the person's animal, else one by position", async () => {
    const { animalFor } = await import(".");
    expect(animalFor({ animal: "owl" }, 0)).toBe("owl");
    expect(animalFor({}, 1)).toBe("bear");
    expect(animalFor({}, 17)).toBe("bear");
  });
});

describe("findFriend (FR-3b)", () => {
  it("finds a saved friend by name, ignoring case and spaces", () => {
    const friends = [
      { id: "1", name: "Ana", uses: 1, lastUsed: 1, animal: "bear" as const },
      { id: "2", name: "Budi", uses: 1, lastUsed: 1 },
    ];
    expect(findFriend(friends, "  ana ")?.id).toBe("1");
    expect(findFriend(friends, "Citra")).toBeUndefined();
  });
});

describe("looks (FR-3b)", () => {
  it("knows its own things to wear only", () => {
    expect(isWear("phones")).toBe(true);
    expect(isWear("crown")).toBe(false);
    expect(isWear(undefined)).toBe(false);
  });

  it("gives everyone a look, also in bills without one", () => {
    expect(lookFor({ animal: "owl", wear: "bow" }, 0)).toEqual({
      kind: "owl",
      wear: "bow",
    });
    expect(lookFor({}, 1)).toEqual({ kind: "bear" });
    const look = looksOf([{ id: "a" }, { id: "b", animal: "pig" }]);
    expect(look("b")).toEqual({ kind: "pig" });
    expect(look("nobody")).toEqual({ kind: "fox" });
  });

  it("a crown or party hat replaces a hat, but not glasses", () => {
    expect(worn(undefined)).toEqual([]);
    expect(worn("cap")).toEqual(["cap"]);
    expect(worn("cap", "crown")).toEqual(["crown"]);
    expect(worn("glasses", "party")).toEqual(["glasses", "party"]);
  });

  it("surprise me always picks another animal", () => {
    for (const r of [0, 0.3, 0.5, 0.999999, 1]) {
      const look = randomLook({ kind: "fox" }, () => r);
      expect(isAnimal(look.kind)).toBe(true);
      expect(look.kind).not.toBe("fox");
      if (look.wear) expect(WEARS.map((w) => w.kind)).toContain(look.wear);
    }
  });
});
