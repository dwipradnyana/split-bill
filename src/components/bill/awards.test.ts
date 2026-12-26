import { describe, expect, it } from "vitest";
import { tableAwards } from "./awards";

const people = ["Ayu", "Budi", "Citra"].map((name) => ({ id: name, name }));
const dish = (...assignedTo: string[]) => ({
  id: assignedTo.join(),
  name: "Nasi",
  quantity: 1,
  unitPrice: 10000,
  assignedTo,
});
describe("table awards", () => {
  it("shares ties and counts distinct dishes, not quantities", () => {
    const awards = tableAwards(people, [
      dish("Ayu", "Budi"),
      dish("Budi"),
      { ...dish("Citra"), quantity: 10 },
    ]);
    expect(awards.sharing).toEqual(people.slice(0, 2));
    expect(awards.sampler).toEqual([people[1]]);
  });
  it("skips awards without a qualifying order", () => {
    expect(tableAwards(people, [dish("Ayu")])).toEqual({
      sharing: [],
      sampler: [],
    });
  });
});
