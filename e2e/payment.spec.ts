import { expect, test, type Page } from "@playwright/test";
import {
  addItem,
  addPeople,
  newBill,
  openPayTo,
  toItems,
  toPayments,
} from "./helpers";

/** A bill with Ayu and Budi, so both become saved friends; ends on Who paid. */
async function billToPayments(page: Page) {
  await newBill(page);
  await addPeople(page, "Ayu", "Budi");
  await toItems(page);
  await addItem(page, "Nasi", "40.000", "All");
  await toPayments(page);
}

test("only Who paid shows the default payer and remembers a different choice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await billToPayments(page);
  const payer = (name: string) =>
    page.getByRole("button", { name: name + " paid the whole bill" });
  await expect(payer("Ayu")).toHaveAttribute("aria-pressed", "true");
  await expect(payer("Ayu").locator("[data-animal]")).toHaveAttribute(
    "data-worn",
    /crown/,
  );
  await payer("Budi").click();
  await expect(payer("Budi")).toHaveAttribute("aria-pressed", "true");
  await page.goto("/bill/setup");
  await expect(page.getByRole("button", { name: /^Edit Budi/ })).toBeVisible();
  await expect(page.getByText("Paid the bill")).toHaveCount(0);
  await expect(
    page.locator('[data-screen="setup"] [data-worn~="crown"]'),
  ).toHaveCount(0);
  await toItems(page);
  await toPayments(page);
  await expect(payer("Budi")).toHaveAttribute("aria-pressed", "true");
  await expect(payer("Ayu")).toHaveAttribute("aria-pressed", "false");
});

async function openFriend(page: Page, name: string) {
  await page.goto("/friends");
  await page.getByRole("button", { name: new RegExp(`Edit ${name}`) }).click();
  return page.getByRole("dialog", { name: `Edit ${name}` });
}

/** Review fix: Enter in a payment sheet saves what was just typed. */
test("pressing Enter in the payment sheet keeps the typed details", async ({
  page,
}) => {
  await billToPayments(page);
  await openFriend(page, "Budi");
  let details = await openPayTo(page, "Budi");
  await details.getByLabel("Bank or e-wallet").fill("GoPay");
  await details.getByLabel("Account or phone number").fill("0812 3456");
  await details.getByLabel("Account name (optional)").fill("Budi S");
  await details.getByLabel("Account name (optional)").press("Enter");
  await expect(details).toBeHidden();

  // Saved right away, even when the person's own sheet is just closed.
  const sheet = await openFriend(page, "Budi");
  await expect(sheet).toContainText("GoPay 0812 3456");
  details = await openPayTo(page, "Budi");
  await expect(details.getByLabel("Account or phone number")).toHaveValue(
    "0812 3456",
  );
  await expect(details.getByLabel("Account name (optional)")).toHaveValue(
    "Budi S",
  );
});

/** Review fix: a mistyped edit never deletes the saved details. */
test("an invalid edit keeps the saved details", async ({ page }) => {
  await billToPayments(page);
  let details = await openPayTo(page, "Ayu");
  await details.getByLabel("Bank or e-wallet").fill("BCA");
  await details.getByLabel("Account or phone number").fill("1234567890");
  await details.getByRole("button", { name: "Save" }).click();
  await expect(details).toBeHidden();

  details = await openPayTo(page, "Ayu");
  await details.getByLabel("Account or phone number").fill("12ab");
  await details.getByRole("button", { name: "Save" }).click();
  await expect(details.getByRole("alert")).toHaveText(
    "Check the number: digits only.",
  );

  const sheet = await openFriend(page, "Ayu");
  await expect(sheet).toContainText("BCA 1234567890");
  await page.goto("/bill/extras");
  await expect(
    page.getByRole("button", { name: /^Where to pay Ayu/ }),
  ).toContainText("BCA 1234567890");
});

/** Review fix: the error names the field that's wrong, and each account has its own names. */
test("the editor names the wrong field and numbers its accounts", async ({
  page,
}) => {
  await billToPayments(page);
  const details = await openPayTo(page, "Ayu");
  await details.getByLabel("Account or phone number").fill("1234567890");
  await details.getByLabel("Account or phone number").blur();
  await expect(details.getByRole("alert")).toHaveText(
    "Type the bank or e-wallet name.",
  );
  await expect(details.getByLabel("Bank or e-wallet")).toHaveAttribute(
    "aria-invalid",
    "true",
  );

  await details.getByLabel("Bank or e-wallet").fill("BCA");
  await details.getByLabel("Bank or e-wallet").blur();
  await expect(details.getByRole("alert")).toHaveCount(0);

  await details.getByRole("button", { name: "Add another" }).click();
  await expect(details.getByLabel("Bank or e-wallet 1")).toHaveValue("BCA");
  await expect(details.getByLabel("Bank or e-wallet 2")).toHaveValue("");
  await expect(details.getByRole("button", { name: "Remove 2" })).toBeVisible();
  // Three at most (FR-52).
  await details.getByRole("button", { name: "Add another" }).click();
  await expect(
    details.getByRole("button", { name: "Add another" }),
  ).toHaveCount(0);
});
