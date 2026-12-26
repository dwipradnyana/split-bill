import { expect, test } from "@playwright/test";
import {
  addItem,
  addPeople,
  newBill,
  preview,
  setReceiptTotal,
  toItems,
  toPayments,
} from "./helpers";

/** Full editor flow at phone width: setup → items → extras → summary (Phase 2 done-when). */
test("build a bill, reload, and see the right split", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu", "Budi", "Citra");
  await toItems(page);

  // Items: there is no way on until everything is assigned (FR-12).
  const next = page.getByRole("link", { name: "Next: who paid" });
  await expect(page.getByText("No items yet")).toBeVisible();
  await expect(next).toHaveCount(0);
  await addItem(page, "Nasi Goreng", "40.000");
  await addItem(page, "Es Teh", "10.000");
  await addItem(page, "Sate", "50.000");
  await addItem(page, "Appetizer", "30.000");
  await expect(page.getByText("Who had this?")).toHaveCount(4);
  await expect(next).toHaveCount(0);
  // The button counts what is left, and goes to the first one.
  await page.getByRole("button", { name: "4 to assign" }).click();
  await expect(
    page.getByRole("button", { name: "Ayu had Nasi Goreng" }),
  ).toBeFocused();

  await page.getByRole("button", { name: "Ayu had Nasi Goreng" }).click();
  await page.getByRole("button", { name: "Budi had Es Teh" }).click();
  await page.getByRole("button", { name: "Citra had Sate" }).click();
  await expect(page.getByRole("button", { name: "1 to assign" })).toBeVisible();
  await page.getByRole("button", { name: "All had Appetizer" }).click();
  await expect(page.getByText("Who had this?")).toHaveCount(0);

  // Nothing is lost on reload (FR-35).
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Citra had Sate" }),
  ).toHaveAttribute("aria-pressed", "true");

  await toPayments(page);

  // Extras: 10% service, then 10% tax on subtotal + service (FR-14).
  const taxAndService = page.getByRole("button", { name: /^Tax & service/ });
  await taxAndService.click();
  for (const type of ["Service", "Tax"]) {
    const sheet = page.getByRole("dialog", { name: "Add tax or service" });
    await sheet.getByRole("button", { name: type, exact: true }).click();
    await sheet.getByLabel("Percent (%)").fill("10");
    await expect(
      sheet.getByText(
        type === "Service" ? /Adds IDR 13[.,]000/ : /Adds IDR 14[.,]300/,
      ),
    ).toBeVisible();
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toBeHidden();
    // Saving shows the list, where another one can be added.
    if (type === "Service")
      await page.getByRole("button", { name: "Add tax or service" }).click();
  }
  const charges = page.getByRole("dialog", { name: "Tax & service" });
  await expect(charges.getByRole("listitem")).toHaveCount(2);
  await charges.getByRole("button", { name: "Done" }).click();
  await expect(taxAndService).toContainText(/27[.,]300/);
  // 130.000 + 13.000 service + 14.300 tax = 157.300
  await expect(page.getByText(/IDR 157[.,]300/).first()).toBeVisible();

  // Receipt check (FR-16).
  const receipt = page.getByRole("button", { name: /^Receipt total/ });
  await setReceiptTotal(page, "160.000");
  await expect(receipt).toContainText(/2[.,]700 lower than the receipt/);
  await setReceiptTotal(page, "157.300");
  await expect(receipt).toContainText("Matches the receipt");

  // Several payers must add up to the total (FR-18).
  await expect(
    page.getByRole("button", { name: "One person" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Ayu paid the whole bill" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Several people" }).click();
  await expect(
    page.getByRole("button", { name: "Several people" }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const n of ["Ayu", "Budi", "Citra"])
    await expect(page.getByLabel(n + " paid")).toBeVisible();
  await page.getByLabel("Budi paid").fill("50.000");
  await expect(page.getByText(/IDR 50[.,]000 too much/)).toBeVisible();
  await page.getByLabel("Budi paid").fill("");
  await expect(page.getByText("Payments add up to the total")).toBeVisible();
  // One tap fills in what is missing.
  await page.getByLabel("Ayu paid").fill("100.000");
  await expect(page.getByText(/IDR 57[.,]300 left to add/)).toBeVisible();
  await page.getByRole("button", { name: "Budi paid the rest" }).click();
  await expect(page.getByLabel("Budi paid")).toHaveValue(/57[.,]?300/);
  await expect(page.getByText("Payments add up to the total")).toBeVisible();
  await page.getByLabel("Budi paid").fill("");
  await page.getByLabel("Ayu paid").fill("157.300");
  await expect(page.getByText("Payments add up to the total")).toBeVisible();

  await page.getByRole("link", { name: "Next: summary" }).click();
  await expect(page).toHaveURL(/\/bill\/summary$/);

  // Summary: Ayu paid everything, so Budi and Citra pay her back.
  await expect(
    page.getByRole("heading", { level: 1, name: "Here's the damage!" }),
  ).toBeVisible();
  const ayu = page.getByRole("article").filter({ hasText: "Ayu" }).first();
  await expect(ayu).toContainText(/Gets back 96[.,]800/);
  await expect(
    page.getByRole("region", { name: "Who pays whom" }),
  ).toBeVisible();
  await expect(page.getByText(/Budi pays Ayu/)).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: /Budi pays Ayu/ }),
  ).toContainText(/24[.,]200/);
  await expect(
    page.getByRole("listitem").filter({ hasText: /Citra pays Ayu/ }),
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
  const image = preview(page);
  await expect(image).toBeVisible({ timeout: 15_000 });
  const size = await image.evaluate((el: HTMLImageElement) => ({
    w: el.naturalWidth,
    h: el.naturalHeight,
  }));
  // Rendered at 2× for sharp text (FR-21).
  expect(size.w).toBe(2160);
  expect(size.h).toBeGreaterThan(2160);
  // The preview stands upright (portrait), not tilted.
  const tilt = await image.evaluate(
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
  await page
    .getByRole("button", { name: "See the bill image full size" })
    .click();
  await expect(
    page.getByRole("img", { name: "Bill image, full size" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(
    page.getByRole("link", { name: "WhatsApp text" }),
  ).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

/** Assign-on-add design: pick who had an item right in the Add item sheet. */
test("assigns people while adding an item", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu", "Budi");
  await toItems(page);
  await addItem(page, "Nasi Goreng", "40.000", "Budi");

  await expect(
    page.getByRole("button", { name: "Budi had Nasi Goreng" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Who had this?")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Next: who paid" }),
  ).toBeVisible();
});

test("several items can be added without closing the sheet", async ({
  page,
}) => {
  await newBill(page);
  await addPeople(page, "Ayu", "Budi");
  await toItems(page);
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  for (const name of ["Nasi", "Teh"]) {
    await sheet.getByLabel("Item name").fill(name);
    await sheet.getByLabel(/Price each/).fill("10.000");
    await sheet.getByRole("button", { name: "All", exact: true }).click();
    await sheet.getByRole("button", { name: "Save and add another" }).click();
    await expect(sheet.getByText(`Added ${name}`)).toBeVisible();
    await expect(sheet.getByLabel("Item name")).toHaveValue("");
    await expect(sheet.getByLabel("Item name")).toBeFocused();
  }
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
});

test("the ocean header stays consistent after going back", async ({ page }) => {
  const color = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await newBill(page);
  await addPeople(page, "Ayu");
  await toItems(page);
  await addItem(page, "Nasi", "10.000", "Ayu");
  await toPayments(page);
  const payments = await color();
  await page.goto("/bill/summary");
  await expect(page.getByRole("link", { name: "Next: share" })).toBeVisible();
  const summary = await color();
  expect(summary).toBe("rgb(0, 105, 148)");
  expect(summary).toBe(payments);

  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/bill\/extras$/);
  await expect.poll(color).toBe(payments);
  await page.getByRole("link", { name: "Next: summary" }).click();
  await expect(page).toHaveURL(/\/bill\/summary$/);
  await expect.poll(color).toBe(summary);
});
