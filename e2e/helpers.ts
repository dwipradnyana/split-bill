import { expect, type Page } from "@playwright/test";

/** Steps nearly every journey starts with. */

/** Home → "Type it in" → Setup. */
export async function newBill(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Type it in" }).click();
  await expect(page).toHaveURL(/\/bill\/setup$/);
}

export async function addPeople(page: Page, ...names: string[]) {
  for (const name of names) {
    await page.getByPlaceholder("Add a name").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
}

export async function setTitle(page: Page, title: string) {
  await page.getByRole("button", { name: /^Bill details/ }).click();
  const sheet = page.getByRole("dialog", { name: "Bill details" });
  await sheet.getByLabel("Title (optional)").fill(title);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
}

export async function toItems(page: Page) {
  await page.getByRole("link", { name: "Next: items" }).click();
  await expect(page).toHaveURL(/\/bill\/items$/);
}

/** Adds an item; `who` are the people picked right in the sheet. */
export async function addItem(
  page: Page,
  name: string,
  price: string,
  ...who: string[]
) {
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  await sheet.getByLabel("Item name").fill(name);
  await sheet.getByLabel(/Price each/).fill(price);
  for (const w of who)
    await sheet.getByRole("button", { name: w, exact: true }).click();
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet).toBeHidden();
}

export async function toPayments(page: Page) {
  await page.getByRole("link", { name: "Next: who paid" }).click();
  await expect(page).toHaveURL(/\/bill\/extras$/);
}

/** Opens "Where to pay …" from the screen or from a person's sheet. */
export async function openPayTo(page: Page, name: string) {
  await page
    .getByRole("button", { name: new RegExp(`^Where to pay ${name}`) })
    .click();
  return page.getByRole("dialog", { name: `Where to pay ${name}` });
}

export async function setReceiptTotal(page: Page, total: string) {
  await page.getByRole("button", { name: /^Receipt total/ }).click();
  const sheet = page.getByRole("dialog", { name: "Receipt total" });
  await sheet.getByLabel(/Total on receipt/).fill(total);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
}

export const preview = (page: Page) =>
  page.getByRole("img", { name: "Bill image preview" });

/** Creates the bill link on the Share screen and returns its address. */
export async function createLink(page: Page): Promise<string> {
  // Every link comes from its own caller, so tests and their retries don't use up
  // the shared publish limit (10/hour).
  await page
    .context()
    .setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${crypto.randomUUID()}` });
  // The preview is drawn in the browser, so once it shows the page is
  // hydrated and its buttons respond (WebKit can lag under load).
  await expect(preview(page)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Create bill link" }).click();
  const text = page
    .getByRole("region", { name: "Bill link" })
    .getByText(/\/b\/[0-9A-Za-z]{10}$/);
  await expect(text).toBeVisible();
  // The address is shown without "http://", which is shorter to read.
  return `http://${(await text.textContent())!.trim()}`;
}
