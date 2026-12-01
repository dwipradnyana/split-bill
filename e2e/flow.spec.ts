import { expect, test, type Page } from "@playwright/test";

async function addItem(page: Page, name: string, price: string) {
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  await sheet.getByLabel("Item name").fill(name);
  await sheet.getByLabel(/Price each/).fill(price);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
}

/** Full editor flow at phone width: setup → items → extras → summary (Phase 2 done-when). */
test("build a bill, reload, and see the right split", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await page.getByRole("button", { name: /Type it in/ }).click();

  // Setup
  for (const name of ["Ayu", "Budi", "Citra"]) {
    await page.getByPlaceholder("Add someone…").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
  await page.getByRole("link", { name: "Next: items" }).click();
  await expect(page).toHaveURL(/\/bill\/items$/);

  // Items: next is blocked until everything is assigned (FR-12).
  await expect(
    page.getByRole("button", { name: "Add at least one item to continue" }),
  ).toBeDisabled();
  await addItem(page, "Nasi Goreng", "40.000");
  await addItem(page, "Es Teh", "10.000");
  await addItem(page, "Sate", "50.000");
  await addItem(page, "Appetizer", "30.000");
  await expect(
    page.getByText("4 items need someone. Tap who had them."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Assign every item to continue" }),
  ).toBeDisabled();

  await page.getByRole("button", { name: "Ayu had Nasi Goreng" }).click();
  await page.getByRole("button", { name: "Budi had Es Teh" }).click();
  await page.getByRole("button", { name: "Citra had Sate" }).click();
  await expect(
    page.getByText("1 item needs someone. Who had the Appetizer?"),
  ).toBeVisible();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Appetizer" })
    .getByRole("button", { name: "Everyone" })
    .click();
  await expect(page.getByText(/needs? someone/)).toBeHidden();

  // Nothing is lost on reload (FR-35).
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Citra had Sate" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: "Next: extras & who paid" }).click();
  await expect(page).toHaveURL(/\/bill\/extras$/);

  // Extras: 10% service, then 10% tax on subtotal + service (FR-14).
  for (const type of ["Service", "Tax"]) {
    await page.getByRole("button", { name: "Add tax or service" }).click();
    const sheet = page.getByRole("dialog", { name: "Add tax or service" });
    await sheet.getByRole("button", { name: type, exact: true }).click();
    await sheet.getByLabel("Percent (%)").fill("10");
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toBeHidden();
  }
  // 130.000 + 13.000 service + 14.300 tax = 157.300
  await expect(page.getByText(/IDR 157[.,]300/).first()).toBeVisible();

  // Receipt check (FR-16).
  await page.getByLabel(/Total on receipt/).fill("160.000");
  await expect(page.getByText(/lower than the receipt/)).toBeVisible();
  await page.getByLabel(/Total on receipt/).fill("157.300");
  await expect(page.getByText("Matches the receipt.")).toBeVisible();

  // Several payers must add up to the total (FR-18).
  await expect(
    page.getByRole("button", { name: "One person" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText("Ayu paid the whole bill, whatever the total becomes."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Several people paid" }).click();
  await expect(
    page.getByRole("button", { name: "Several people paid" }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const n of ["Ayu", "Budi", "Citra"])
    await expect(page.getByLabel(n + " paid")).toBeVisible();
  await page.getByLabel("Budi paid").fill("50.000");
  await expect(page.getByText(/^Paid so far .* · .* over$/)).toBeVisible();
  await page.getByLabel("Budi paid").fill("");
  await expect(page.getByText("Payments add up to the total.")).toBeVisible();

  await page.getByRole("link", { name: "Next: summary" }).click();
  await expect(page).toHaveURL(/\/bill\/summary$/);

  // Summary: Ayu paid everything, so Budi and Citra pay her back.
  await expect(
    page.getByRole("heading", { level: 1, name: /Here's the\s*damage!/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Bill the toucan celebrating" }),
  ).toBeVisible();
  const ayu = page.getByRole("article").filter({ hasText: "Ayu" }).first();
  await expect(ayu).toContainText(/Paid .* · Gets back/);
  await expect(
    page.getByRole("region", { name: "Who pays whom" }),
  ).toBeVisible();
  await expect(page.getByText(/Budi → Ayu/)).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: /Budi → Ayu/ }),
  ).toContainText(/24[.,]200/);
  await expect(
    page.getByRole("listitem").filter({ hasText: /Citra → Ayu/ }),
  ).toContainText(/72[.,]600/);

  // Every step can go straight home; the bill stays saved.
  for (const step of ["setup", "items", "extras", "summary"]) {
    await page.goto(`/bill/${step}`);
    await expect(
      page.getByRole("link", { name: "Back to home" }),
    ).toHaveAttribute("href", "/");
  }

  // Share: the PNG is made on the device, 1080 px wide (FR-21, FR-24).
  await page.getByRole("link", { name: "Next: share" }).click();
  await expect(page).toHaveURL(/\/bill\/share$/);
  const preview = page.getByRole("img", { name: "Bill image preview" });
  await expect(preview).toBeVisible({ timeout: 15_000 });
  const size = await preview.evaluate((el: HTMLImageElement) => ({
    w: el.naturalWidth,
    h: el.naturalHeight,
  }));
  // Rendered at 2× for sharp text (FR-21).
  expect(size.w).toBe(2160);
  expect(size.h).toBeGreaterThan(2160);
  // The preview stands upright (portrait), not tilted.
  const tilt = await preview.evaluate(
    (el) =>
      getComputedStyle(el.parentElement!).transform +
      getComputedStyle(el.parentElement!).rotate,
  );
  expect(tilt).toBe("nonenone");
  await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Save image" })).toHaveAttribute(
    "download",
    /\.png$/,
  );
  await expect(
    page.getByRole("link", { name: "Send text on WhatsApp" }),
  ).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

/** Assign-on-add design: pick who had an item right in the Add item sheet. */
test("assigns people while adding an item", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await page.getByRole("button", { name: /Type it in/ }).click();
  for (const name of ["Ayu", "Budi"]) {
    await page.getByPlaceholder("Add someone…").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
  await page.getByRole("link", { name: "Next: items" }).click();

  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  await sheet.getByLabel("Item name").fill("Nasi Goreng");
  await sheet.getByLabel(/Price each/).fill("40.000");
  await sheet.getByRole("button", { name: "Budi" }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();

  await expect(
    page.getByRole("button", { name: "Budi had Nasi Goreng" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/needs? someone/)).toBeHidden();
  await expect(
    page.getByRole("link", { name: "Next: extras & who paid" }),
  ).toBeVisible();
});
