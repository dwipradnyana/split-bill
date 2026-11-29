import { expect, test, type Page } from "@playwright/test";

async function newBill(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await expect(page).toHaveURL(/\/new$/);
  await page.getByRole("button", { name: /Type it in/ }).click();
  await expect(page).toHaveURL(/\/bill\/setup$/);
}

async function addPerson(page: Page, name: string) {
  await page.getByPlaceholder("Add someone…").fill(name);
  await page.getByRole("button", { name: "Add person" }).click();
}

test("home shows the main action and an empty list", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Split it\s*with Bill/ }),
  ).toBeVisible();
  await expect(page.getByText("No bills yet")).toBeVisible();

  const box = await page
    .getByRole("link", { name: /Start a new bill/ })
    .boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44); // NFR-2
});

test("a bill left empty is dropped, not kept as a draft", async ({ page }) => {
  await newBill(page);
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("No bills yet")).toBeVisible();

  await newBill(page);
  await addPerson(page, "Ayu");
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page.getByText("No bills yet")).toBeHidden();
  await expect(page.getByText("Draft")).toBeVisible();
});

test("the Start screen offers scanning and typing (FR-41)", async ({
  page,
}) => {
  await page.goto("/new");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /How do you want\s*to start\?/,
    }),
  ).toBeVisible();
  // The scan card opens the camera or gallery through a labelled file input.
  const scan = page.getByLabel("Scan the receipt");
  await expect(scan).toHaveAttribute("type", "file");
  await expect(scan).toHaveAttribute("accept", "image/*");
  // No `capture`: it would force the camera and hide the gallery on phones.
  await expect(scan).not.toHaveAttribute("capture");
  await expect(scan).toBeEnabled();
  await page.getByRole("button", { name: /Type it in/ }).click();
  await expect(page).toHaveURL(/\/bill\/setup$/);
  await expect(page.getByText("Step 1 of 5")).toBeVisible();
});

test("no horizontal scroll at phone width", async ({ page }) => {
  for (const path of ["/", "/new", "/friends"]) {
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

  await page.getByLabel("Title (optional)").fill("Dinner at Warung X");
  await addPerson(page, "Ayu");
  await addPerson(page, "Budi");
  await addPerson(page, "  budi ");
  await expect(page.getByText("budi is already on this bill.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(2);

  // Currency picker with search (FR-2).
  await page.getByRole("button", { name: /Currency IDR/ }).click();
  const sheet = page.getByRole("dialog", { name: "Currency" });
  await sheet.getByPlaceholder("Search currencies").fill("dollar");
  await sheet.getByRole("button", { name: /USD/ }).click();
  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Currency USD/ }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Title (optional)")).toHaveValue(
    "Dinner at Warung X",
  );
  await expect(page.getByRole("button", { name: "Edit Budi" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Currency USD/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Next: items" }).click();
  await expect(page).toHaveURL(/\/bill\/items$/);

  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /^Dinner at Warung X/ }),
  ).toContainText("USD 0.00");
});

test("rename and remove people, with confirmation (FR-3)", async ({ page }) => {
  await newBill(page);
  await addPerson(page, "Ayu");
  await addPerson(page, "Budi");

  await page.getByRole("button", { name: "Edit Budi" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Budi" });
  await edit.getByLabel("Name").fill("ayu");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByRole("alert")).toHaveText(
    "ayu is already on this bill.",
  );
  await edit.getByLabel("Name").fill("Budi Santoso");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Budi Santoso" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Edit Budi Santoso" }).click();
  await page.getByRole("button", { name: "Remove from bill" }).click();
  const confirm = page.getByRole("dialog", { name: "Remove from bill" });
  await expect(confirm).toContainText("Remove Budi Santoso from this bill?");
  await confirm.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(1);
});

test("saved friends appear as quick-add chips and can be managed (FR-4 – FR-6)", async ({
  page,
}) => {
  await newBill(page);
  await addPerson(page, "Ayu");
  await addPerson(page, "Citra");

  // A second bill offers both names, filtered by typing.
  await newBill(page);
  await expect(page.getByRole("button", { name: "Add Ayu" })).toBeVisible();
  await page.getByPlaceholder("Add someone…").fill("cit");
  await expect(page.getByRole("button", { name: "Add Ayu" })).toBeHidden();
  await page.getByRole("button", { name: "Add Citra" }).click();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toBeVisible();

  await page.goto("/friends");
  await expect(
    page.getByRole("heading", { level: 1, name: /Saved\s*friends/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toContainText(
    "Added 2 times",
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
    .getByRole("dialog", { name: "Delete" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("button", { name: "Edit Citra" })).toBeHidden();
});

test("duplicate and delete bills from home (FR-36)", async ({ page }) => {
  await newBill(page);
  await page.getByLabel("Title (optional)").fill("Team lunch");
  await addPerson(page, "Ayu");
  await page.goto("/");

  await page.getByRole("button", { name: "Actions for Team lunch" }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("button", { name: /^Team lunch \(copy\)/ }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Actions for Team lunch (copy)" })
    .click();
  await page.getByRole("button", { name: "Delete bill" }).click();
  await page
    .getByRole("dialog", { name: "Delete bill" })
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

test("each person gets an animal, and the owner can pick one (FR-3b)", async ({
  page,
}) => {
  await newBill(page);
  await addPerson(page, "Ayu");
  await addPerson(page, "Budi");
  const face = (name: string) =>
    page
      .getByRole("button", { name: new RegExp(`^Edit ${name}`) })
      .locator("[data-animal]");
  await expect(face("Ayu")).toHaveAttribute("data-animal", "fox");
  await expect(face("Budi")).toHaveAttribute("data-animal", "bear");
  await expect(page.getByRole("button", { name: /^Edit Ayu/ })).toContainText(
    "Pays by default",
  );

  const picker = page.getByRole("radiogroup", {
    name: "Animal for the new person",
  });
  await expect(picker.getByRole("radio", { name: "Cat" })).toBeChecked();
  // Every face is a full 44 px target that does not overlap its neighbour,
  // even on the narrowest supported phone (NFR-1, NFR-2).
  await page.setViewportSize({ width: 360, height: 780 });
  const boxes = await picker
    .getByRole("radio")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  for (const [i, b] of boxes.entries()) {
    expect(b.width).toBeGreaterThanOrEqual(44);
    const next = boxes[i + 1];
    if (next && next.top === b.top)
      expect(next.left).toBeGreaterThanOrEqual(b.right);
  }
  await picker.getByRole("radio", { name: "Owl" }).click();
  await addPerson(page, "Citra");
  await expect(face("Citra")).toHaveAttribute("data-animal", "owl");

  await page.getByRole("button", { name: /^Edit Budi/ }).click();
  await page
    .getByRole("radiogroup", { name: "Animal for Budi" })
    .getByRole("radio", { name: "Koala" })
    .click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(face("Budi")).toHaveAttribute("data-animal", "koala");
});
