import { expect, test } from "@playwright/test";

test("home screen shows the app name and the main action", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Split Bill" }),
  ).toBeVisible();

  const newBill = page.getByRole("button", { name: "New bill" });
  await expect(newBill).toBeVisible();

  // NFR-2: tap targets at least 44x44 px.
  const box = await newBill.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
});

test("no horizontal scroll at phone width", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
