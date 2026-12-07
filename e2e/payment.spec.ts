import { expect, test, type Page } from "@playwright/test";

/** A bill with Ayu and Budi, so both become saved friends; ends on extras. */
async function billToExtras(page: Page) {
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
  await sheet.getByLabel("Item name").fill("Nasi");
  await sheet.getByLabel(/Price each/).fill("40.000");
  await sheet.getByRole("button", { name: "Everyone" }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Next: extras & who paid" }).click();
}

async function openFriend(page: Page, name: string) {
  await page.goto("/friends");
  await page.getByRole("button", { name: new RegExp(`Edit ${name}`) }).click();
  return page.getByRole("dialog", { name: `Edit ${name}` });
}

/** Review fix: Enter in the Friends sheet saves what was just typed. */
test("pressing Enter in the friend sheet keeps the typed details", async ({
  page,
}) => {
  await billToExtras(page);
  let sheet = await openFriend(page, "Budi");
  const details = sheet.getByRole("group", { name: "Where to pay Budi" });
  await details.getByRole("button", { name: "Add bank or e-wallet" }).click();
  await details.getByLabel("Bank or e-wallet").fill("GoPay");
  await details.getByLabel("Account / phone number").fill("0812 3456");
  await details.getByLabel("Account name (optional)").fill("Budi S");
  await details.getByLabel("Account name (optional)").press("Enter");
  await expect(sheet).toBeHidden();

  sheet = await openFriend(page, "Budi");
  await expect(sheet.getByLabel("Account / phone number")).toHaveValue(
    "0812 3456",
  );
  await expect(sheet.getByLabel("Account name (optional)")).toHaveValue(
    "Budi S",
  );
});

/** Review fix: a mistyped edit never deletes the saved details. */
test("an invalid edit keeps the saved details", async ({ page }) => {
  await billToExtras(page);
  const details = page.getByRole("group", { name: "Where to pay Ayu" });
  await details.getByRole("button", { name: "Add bank or e-wallet" }).click();
  await details.getByLabel("Bank or e-wallet").fill("BCA");
  await details.getByLabel("Account / phone number").fill("1234567890");
  await details.getByLabel("Account / phone number").blur();

  await details.getByLabel("Account / phone number").fill("12ab");
  await details.getByLabel("Account / phone number").blur();
  await expect(details.getByRole("alert")).toBeVisible();

  const sheet = await openFriend(page, "Ayu");
  await expect(sheet.getByLabel("Account / phone number")).toHaveValue(
    "1234567890",
  );
  await page.goto("/bill/extras");
  await expect(
    page
      .getByRole("group", { name: "Where to pay Ayu" })
      .getByLabel("Account / phone number"),
  ).toHaveValue("1234567890");
});

/** Review fix: the error names the field that's wrong, and each row has its own names. */
test("the editor names the wrong field and numbers its rows", async ({
  page,
}) => {
  await billToExtras(page);
  const details = page.getByRole("group", { name: "Where to pay Ayu" });
  await details.getByRole("button", { name: "Add bank or e-wallet" }).click();
  await details.getByLabel("Account / phone number").fill("1234567890");
  await details.getByLabel("Account / phone number").blur();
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
});
