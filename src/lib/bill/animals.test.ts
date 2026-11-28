import { describe, expect, it } from "vitest";
import { contrast } from "../theme";
import {
  addPerson,
  ANIMALS,
  animalStyle,
  createBill,
  ensureAnimals,
  isAnimal,
  nextAnimal,
  recordFriend,
  setPersonAnimal,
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
  it("lists the 8 animals in order", () => {
    expect(ANIMALS.map((a) => a.kind)).toEqual([
      "fox",
      "bear",
      "cat",
      "frog",
      "panda",
      "bunny",
      "owl",
      "koala",
    ]);
  });

  it("picks the first unused animal", () => {
    expect(nextAnimal([])).toBe("fox");
    expect(nextAnimal(["fox", "cat"])).toBe("bear");
    expect(nextAnimal([undefined, "fox"])).toBe("bear");
  });

  it("repeats in order after all 8 are used", () => {
    const all = ANIMALS.map((a) => a.kind);
    expect(nextAnimal(all)).toBe("fox");
    expect(nextAnimal([...all, "fox"])).toBe("bear");
  });

  it("ink #1C1530 reads on every card and tint color", () => {
    for (const a of ANIMALS) {
      expect(contrast("#1C1530", a.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#1C1530", a.tint)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("knows its own kinds only", () => {
    expect(isAnimal("owl")).toBe(true);
    expect(isAnimal("dragon")).toBe(false);
    expect(isAnimal(3)).toBe(false);
    expect(animalStyle("fox")).toEqual({ tint: "#FFE2CC", card: "#FFB020" });
  });

  it("gives new people the next animal, or the one chosen", () => {
    const bill = add(add(add(base(), "Ayu"), "Budi"), "Citra", "owl");
    expect(bill.people.map((p) => p.animal)).toEqual(["fox", "bear", "owl"]);
  });

  it("changes a person's animal", () => {
    const bill = setPersonAnimal(add(base(), "Ayu"), "ayu", "koala");
    expect(bill.people[0].animal).toBe("koala");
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
      { id: "1", name: "Ayu", uses: 1, lastUsed: 1, animal: "cat" as const },
    ];
    expect(recordFriend(friends, "Ayu", 9, () => "x")?.animal).toBe("cat");
    expect(recordFriend(friends, "Ayu", 9, () => "x", "owl")?.animal).toBe(
      "owl",
    );
    expect(recordFriend([], "Budi", 9, () => "x", "frog")?.animal).toBe("frog");
  });
});

describe("animalFor", () => {
  it("uses the person's animal, else one by position", async () => {
    const { animalFor } = await import(".");
    expect(animalFor({ animal: "owl" }, 0)).toBe("owl");
    expect(animalFor({}, 1)).toBe("bear");
    expect(animalFor({}, 9)).toBe("bear");
  });
});

describe("friendAnimal (FR-3b)", () => {
  it("finds a saved friend's animal by name, ignoring case and spaces", async () => {
    const { friendAnimal } = await import(".");
    const friends = [
      { id: "1", name: "Ana", uses: 1, lastUsed: 1, animal: "bear" as const },
      { id: "2", name: "Budi", uses: 1, lastUsed: 1 },
    ];
    expect(friendAnimal(friends, "  ana ")).toBe("bear");
    expect(friendAnimal(friends, "Budi")).toBeUndefined();
    expect(friendAnimal(friends, "Citra")).toBeUndefined();
  });
});
