import { expect, test } from "@playwright/test";
import { addPeople, newBill, setTitle, toItems } from "./helpers";

test("home shows the main action and an empty list", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Split it\s*with Bill/ }),
  ).toBeVisible();
  await expect(page.getByText("No bills yet")).toBeVisible();

  for (const target of [
    page.locator('label[for="scan-photo"]'),
    page.getByRole("button", { name: "Type it in" }),
    page.getByRole("button", { name: "How it works" }),
    page.getByRole("link", { name: "Your friends" }),
  ])
    expect(
      Math.round((await target.boundingBox())!.height),
    ).toBeGreaterThanOrEqual(44); // NFR-2
});

test("a bill left empty is dropped, not kept as a draft", async ({ page }) => {
  await newBill(page);
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("No bills yet")).toBeVisible();

  await newBill(page);
  await addPeople(page, "Ayu");
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page.getByText("No bills yet")).toBeHidden();
  await expect(page.getByText("Draft")).toBeVisible();
});

test("Home offers scanning and typing (FR-41)", async ({ page }) => {
  await page.goto("/");
  // The scan button opens the camera or gallery through a labelled file input.
  const scan = page.locator("#scan-photo");
  await expect(scan).toHaveAccessibleName("Scan receipt");
  await expect(scan).toHaveAttribute("type", "file");
  await expect(scan).toHaveAttribute("accept", "image/*");
  // No `capture`: it would force the camera and hide the gallery on phones.
  await expect(scan).not.toHaveAttribute("capture");
  await expect(scan).toBeEnabled();
  await page.getByRole("button", { name: "Type it in" }).click();
  await expect(page).toHaveURL(/\/bill\/setup$/);
  await expect(page.getByText("Step 1 of 5")).toBeVisible();
});

test("the old Start address goes to Home", async ({ page }) => {
  await page.goto("/new");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Type it in" })).toBeVisible();
});

test("no horizontal scroll at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/friends", "/offline", "/nope"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, path).toBe(false);
  }
});

test("set up a bill, and it survives a reload (FR-1 – FR-3, FR-35)", async ({
  page,
}) => {
  await newBill(page);
  await expect(page.getByText("Step 1 of 5")).toBeVisible();

  // Next is blocked until someone is added.
  await expect(
    page.getByRole("button", { name: "Next: items" }),
  ).toBeDisabled();

  await setTitle(page, "Dinner at Warung X");
  await addPeople(page, "Ayu");
  await addPeople(page, "Budi");
  await addPeople(page, "  budi ");
  await expect(
    page.getByText("budi is already on this bill. Try budi S."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(2);

  // Currency picker with search (FR-2), inside the bill's details.
  const row = page.getByRole("button", { name: /^Bill details/ });
  await row.click();
  await page.getByRole("button", { name: /^Currency.*IDR$/ }).click();
  const sheet = page.getByRole("dialog", { name: "Currency" });
  await sheet.getByPlaceholder("Search currencies").fill("dollar");
  await sheet.getByRole("button", { name: /USD/ }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText(/Dinner at Warung X.*USD/);

  await page.reload();
  await expect(row).toContainText(/Dinner at Warung X.*USD/);
  await expect(page.getByRole("button", { name: "Edit Budi" })).toBeVisible();

  await toItems(page);

  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /^Dinner at Warung X/ }),
  ).toContainText("USD 0.00");
});

test("rename and remove people, with confirmation (FR-3)", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await addPeople(page, "Budi");

  await page.getByRole("button", { name: "Edit Budi" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Budi" });
  await edit.getByLabel("Name").fill("ayu");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByRole("alert")).toHaveText(
    "ayu is already on this bill. Try ayu S.",
  );
  await edit.getByLabel("Name").fill("Budi Santoso");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Budi Santoso" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Edit Budi Santoso" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove" })
    .click();
  const confirm = page.getByRole("dialog", { name: "Remove Budi Santoso?" });
  await expect(confirm).toContainText("They'll be taken off this bill.");
  await confirm.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(1);
});

test("saved friends appear as quick-add chips and can be managed (FR-4 – FR-6)", async ({
  page,
}) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await addPeople(page, "Citra");

  // A second bill offers both names, filtered by typing.
  await newBill(page);
  await expect(page.getByRole("button", { name: "Add Ayu" })).toBeVisible();
  await page.getByPlaceholder("Add a name").fill("cit");
  await expect(page.getByRole("button", { name: "Add Ayu" })).toBeHidden();
  await page.getByRole("button", { name: "Add Citra" }).click();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toBeVisible();

  await page.goto("/friends");
  await expect(
    page.getByRole("heading", { level: 1, name: "Your friends" }),
  ).toBeVisible();
  await expect(page.getByText("2 regulars. I know them all.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toContainText(
    "No account yet",
  );

  // Search filters the list.
  await page.getByLabel("Search friends").fill("cit");
  await expect(page.getByRole("button", { name: "Edit Ayu" })).toBeHidden();
  await page.getByLabel("Search friends").fill("");

  // A friend's animal can be changed (FR-3b).
  await page.getByRole("button", { name: "Edit Citra" }).click();
  await page
    .getByRole("radiogroup", { name: "Animal for Citra" })
    .getByRole("radio", { name: "Panda" })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Citra" }).locator("[data-animal]"),
  ).toHaveAttribute("data-animal", "panda");

  await page.getByRole("button", { name: "Edit Ayu" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Ayu Lestari");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Ayu Lestari" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Edit Citra" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete Citra?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toBeHidden();
});

test("duplicate and delete bills from home (FR-36)", async ({ page }) => {
  await newBill(page);
  await setTitle(page, "Team lunch");
  await addPeople(page, "Ayu");
  await page.goto("/");

  await page.getByRole("button", { name: "More for Team lunch" }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("button", { name: /^Team lunch \(copy\)/ }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "More for Team lunch (copy)" })
    .click();
  await page.getByRole("button", { name: "Delete bill" }).click();
  await page
    .getByRole("dialog", { name: "Delete Team lunch (copy)?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(
    page.getByRole("button", { name: /^Team lunch \(copy\)/ }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: /^Team lunch .*Draft$/ }),
  ).toBeVisible();
});

test("the old theme screen is gone (decision 29)", async ({ page }) => {
  const res = await page.goto("/theme");
  expect(res?.status()).toBe(404);
});

test("each person gets an animal, and the owner can change it (FR-3b)", async ({
  page,
}) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await addPeople(page, "Budi");
  const face = (name: string) =>
    page
      .getByRole("button", { name: new RegExp(`^Edit ${name}`) })
      .locator("[data-animal]");
  await expect(face("Ayu")).toHaveAttribute("data-animal", "fox");
  await expect(face("Budi")).toHaveAttribute("data-animal", "bear");
  await expect(page.getByText("Paid the bill")).toHaveCount(0);
  await expect(face("Ayu")).not.toHaveAttribute("data-worn", /crown/);

  // Every face is a full 44 px target that does not overlap its neighbour,
  // even on the narrowest supported phone (NFR-1, NFR-2).
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole("button", { name: /^Edit Budi/ }).click();
  const animals = page.getByRole("radiogroup", { name: "Animal for Budi" });
  const wear = page.getByRole("radiogroup", {
    name: "Something to wear for Budi",
  });
  await expect(animals.getByRole("radio")).toHaveCount(16);
  await expect(animals.getByRole("radio", { name: "Bear" })).toBeChecked();
  await expect(wear.getByRole("radio", { name: "None" })).toBeChecked();
  for (const group of [animals, wear]) {
    const boxes = await group
      .getByRole("radio")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    for (const [i, b] of boxes.entries()) {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      const next = boxes[i + 1];
      if (next && next.top === b.top)
        expect(next.left).toBeGreaterThanOrEqual(b.right);
    }
  }
  await animals.getByRole("radio", { name: "Axolotl" }).click();
  await wear.getByRole("radio").nth(1).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(face("Budi")).toHaveAttribute("data-animal", "axolotl");
  await expect(face("Budi")).toHaveAttribute("data-worn", /./);

  // The friend keeps the look on the next bill.
  await newBill(page);
  await page.getByRole("button", { name: "Add Budi" }).click();
  await expect(face("Budi")).toHaveAttribute("data-animal", "axolotl");
});

test("Surprise me changes the animal (FR-3b)", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await page.getByRole("button", { name: /^Edit Ayu/ }).click();
  await page.getByRole("button", { name: "Surprise me" }).click();
  await expect(
    page
      .getByRole("radiogroup", { name: "Animal for Ayu" })
      .getByRole("radio", { name: "Fox" }),
  ).not.toBeChecked();
});
