import { expect, test } from "@playwright/test";
import { addItem, addPeople, newBill, preview, toItems } from "./helpers";

/** UX audit fixes: nothing typed or deleted is lost by accident. */

test("Next adds a name that was typed but not added", async ({ page }) => {
  await newBill(page);
  const field = page.getByPlaceholder("Add a name");
  const next = page.getByRole("link", { name: "Next: items" });

  // Even the very first name counts.
  await field.fill("Ayu");
  await next.click();
  await expect(page).toHaveURL(/\/bill\/items$/);
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: /Edit Ayu/ })).toBeVisible();
  await expect(field).toHaveValue("");

  // A name that can't be added stays, with the reason.
  await field.fill("ayu");
  await next.click();
  await expect(
    page.getByText("ayu is already on this bill. Try ayu S."),
  ).toBeVisible();
  await expect(field).toHaveValue("ayu");
  await expect(field).toBeFocused();
  await expect(page).toHaveURL(/\/bill\/setup$/);
});

test("a tap outside keeps a sheet with typed text open", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await toItems(page);
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });

  // Nothing typed yet: tapping outside closes it.
  await page.mouse.click(100, 10);
  await expect(sheet).toBeHidden();

  await page.getByRole("button", { name: "Add item" }).click();
  await sheet.getByLabel("Item name").fill("Nasi");
  await page.mouse.click(100, 10);
  await expect(sheet.getByLabel("Item name")).toHaveValue("Nasi");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
});

test("a deleted item can be undone", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await toItems(page);
  for (const n of ["Nasi", "Teh", "Sate"])
    await addItem(page, n, "10.000", "All");

  await page.getByRole("button", { name: /Edit Teh/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Deleted Teh")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(2);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("article").nth(1)).toContainText("Teh");
  await expect(
    page.getByRole("button", { name: "Ayu had Teh" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Deleted Teh")).toBeHidden();
});

test("Share has no blank space below the content", async ({ page }) => {
  await newBill(page);
  await addPeople(page, "Ayu");
  await toItems(page);
  for (const n of ["Nasi", "Teh", "Sate"])
    await addItem(page, n, "10.000", "All");
  await page.goto("/bill/share");
  await expect(preview(page)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const main = [...document.querySelectorAll("main")].find(
          (m) => m.offsetHeight > 0,
        )!;
        const end = main.getBoundingClientRect().bottom + window.scrollY;
        return document.documentElement.scrollHeight - Math.round(end);
      }),
    )
    .toBeLessThanOrEqual(1);
});

test("long names and big amounts don't overlap the Mark paid button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await newBill(page);
  await addPeople(page, "Ayu", "Christina", "Bartholomewalexander".repeat(3));
  await toItems(page);
  await addItem(page, "Villa", "37.500.000", "All");
  await page.goto("/bill/summary");
  const buttons = page.getByRole("button", { name: /^Mark paid: / });
  await expect(buttons).toHaveCount(2);
  for (const i of [0, 1]) {
    const button = (await buttons.nth(i).boundingBox())!;
    const amount = (await page.locator(`#settle-amount-${i}`).boundingBox())!;
    const beside = amount.x + amount.width <= button.x;
    const above = amount.y + amount.height <= button.y;
    expect(beside || above).toBe(true);
    expect(amount.x + amount.width).toBeLessThanOrEqual(344);
  }
});
