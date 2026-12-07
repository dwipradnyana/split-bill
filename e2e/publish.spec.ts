import { expect, test, type Page } from "@playwright/test";

async function addItem(page: Page, name: string, price: string) {
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  await sheet.getByLabel("Item name").fill(name);
  await sheet.getByLabel(/Price each/).fill(price);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("button", { name: "Everyone" })
    .click();
}

/** Phase 4 done-when: publish → open link → edit → update → unpublish. */
test("publish a bill, update it, then unpublish", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await page.getByRole("button", { name: /Type it in/ }).click();
  await page.getByLabel("Title (optional)").fill("Dinner at Warung X");
  for (const name of ["Ayu", "Budi"]) {
    await page.getByPlaceholder("Add someone…").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
  await page.getByRole("link", { name: "Next: items" }).click();
  await addItem(page, "Nasi", "40.000");
  await page.goto("/bill/share");
  // The preview is drawn in the browser, so once it shows the page is
  // hydrated and its buttons respond (WebKit can lag under load).
  await expect(
    page.getByRole("img", { name: "Bill image preview" }),
  ).toBeVisible();

  // Publish (FR-26): optional, with a privacy note.
  await expect(page.getByText("Want a link too?")).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Bill image preview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create view link" }).click();
  const panel = page.getByRole("region", { name: "View link" });
  const linkText = panel.getByText(/\/b\/[0-9A-Za-z]{10}$/);
  await expect(linkText).toBeVisible();
  const link = (await linkText.textContent())!.trim();
  await expect(panel.getByText(/^Read-only · available until/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Unpublish" })).toBeVisible();

  // Friends open the read-only page (FR-27, FR-28, NFR-11).
  const viewer = await context.newPage();
  await viewer.goto(link);
  await expect(
    viewer.getByRole("heading", { level: 1, name: "Dinner at Warung X" }),
  ).toBeVisible();
  await expect(viewer.getByText("IDR 40,000").first()).toBeVisible();
  await expect(
    viewer.getByText("Find your name to see what you owe and why."),
  ).toBeVisible();
  for (const n of ["Ayu", "Budi"])
    await expect(
      viewer.locator("details").filter({ hasText: n }).first(),
    ).toBeVisible();
  await expect(
    viewer.getByText(
      "Pay each other directly. Split Bill never handles money.",
    ),
  ).toBeVisible();
  await expect(viewer.getByText(/Last updated/)).toBeVisible();
  await expect(viewer.getByText(/Available until/)).toBeVisible();
  await expect(viewer.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  // No editing controls (FR-28); Copy buttons are the only buttons.
  await expect(
    viewer.getByRole("button").filter({ hasNotText: "Copy" }),
  ).toHaveCount(0);

  // Home marks it as shared (FR-36).
  await page.goto("/");
  await expect(page.getByText("Shared", { exact: true })).toBeVisible();

  // Edit, then update the link (FR-29).
  await page.getByRole("button", { name: /^Dinner at Warung X/ }).click();
  // Opening the bill moves to its step; let that finish before jumping.
  await expect(page).toHaveURL(/\/bill\/summary$/);
  await page.goto("/bill/items");
  await addItem(page, "Teh", "10.000");
  await page.goto("/bill/share");
  await expect(
    page.getByText(
      "You changed the bill after sharing. Update the link, then share the new image.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Update link" }).click();
  await expect(page.getByText("Link updated.")).toBeVisible();
  await expect(page.getByText(/You changed the bill/)).toBeHidden();

  await viewer.reload();
  await expect(viewer.getByText("IDR 50,000").first()).toBeVisible();

  // Only the owner can change it (FR-38).
  const slug = link.split("/").pop();
  const noToken = await page.request.put(`/api/bills/${slug}`, { data: {} });
  expect(noToken.status()).toBe(401);

  // Unpublish (FR-30, FR-31b).
  await page.getByRole("button", { name: "Unpublish" }).first().click();
  const confirm = page.getByRole("dialog", { name: "Unpublish" });
  await confirm.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText("Link removed.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create view link" }),
  ).toBeVisible();

  await viewer.reload();
  await expect(
    viewer.getByRole("heading", { name: "This bill is no longer available" }),
  ).toBeVisible();
});

test("a link that never existed shows the unavailable page", async ({
  page,
}) => {
  await page.goto("/b/AAAAAAAAAA");
  await expect(
    page.getByRole("heading", { name: "This bill is no longer available" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Split your own bill" }),
  ).toHaveAttribute("href", "/");
  await page.goto("/b/short");
  await expect(
    page.getByRole("heading", { name: "This bill is no longer available" }),
  ).toBeVisible();
});

/** Builds Ayu + Budi sharing Nasi 40.000 (Ayu paid), with Ayu's BCA account, and publishes it. */
async function publishWithPayTo(page: Page): Promise<string> {
  // Each test is its own caller, so the publish limit (10/hour) isn't shared.
  await page
    .context()
    .setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${crypto.randomUUID()}` });
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await page.getByRole("button", { name: /Type it in/ }).click();
  await page.getByLabel("Title (optional)").fill("Lunch");
  for (const name of ["Ayu", "Budi"]) {
    await page.getByPlaceholder("Add someone…").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
  await page.getByRole("link", { name: "Next: items" }).click();
  await addItem(page, "Nasi", "40.000");
  await page.getByRole("link", { name: "Next: extras & who paid" }).click();

  const details = page.getByRole("group", { name: "Where to pay Ayu" });
  await details.getByRole("button", { name: "Add bank or e-wallet" }).click();
  await details.getByLabel("Bank or e-wallet").fill("BCA");
  await details.getByLabel("Account / phone number").fill("1234 5678-90");
  await details.getByLabel("Account name (optional)").fill("Ayu P");
  await details.getByLabel("Account name (optional)").blur();
  await expect(
    page.getByText("Shown only on the view link, never on the image."),
  ).toBeVisible();

  await page.goto("/bill/share");
  await expect(
    page.getByRole("img", { name: "Bill image preview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create view link" }).click();
  const panel = page.getByRole("region", { name: "View link" });
  const linkText = panel.getByText(/\/b\/[0-9A-Za-z]{10}$/);
  await expect(linkText).toBeVisible();
  return (await linkText.textContent())!.trim();
}

/** Payment-info design: owner adds payment details and marks a transfer paid. */
test("owner adds payment details and marks a transfer paid", async ({
  page,
  context,
}) => {
  const link = await publishWithPayTo(page);
  await page.goto("/bill/summary");
  const toggle = page.getByRole("button", { name: "Budi paid Ayu" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 of 1 paid")).toBeVisible();
  await expect(page.getByText(/link wasn't updated/)).toBeHidden();

  const viewer = await context.newPage();
  await viewer.goto(link);
  await expect(viewer.getByText("1 of 1 paid")).toBeVisible();
  await expect(
    viewer
      .getByRole("region", { name: "Who pays whom" })
      .getByText("Paid", { exact: true }),
  ).toBeVisible();
});

test("paid toggle offline keeps the mark and shows the notice", async ({
  page,
  context,
}) => {
  await publishWithPayTo(page);
  await page.goto("/bill/summary");
  const toggle = page.getByRole("button", { name: "Budi paid Ayu" });
  await expect(toggle).toBeVisible();
  await context.setOffline(true);
  await toggle.click();
  await expect(page.getByText(/link wasn't updated/)).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await context.setOffline(false);

  await page.goto("/bill/share");
  await expect(
    page.getByText(/You changed the bill after sharing/),
  ).toBeVisible();
});

test("view page shows payment details and copies the number", async ({
  page,
  context,
  browserName,
}) => {
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const link = await publishWithPayTo(page);

  // The image never carries payment details (FR-23).
  await page.goto("/bill/share");
  await expect(
    page.getByRole("img", { name: "Bill image preview" }),
  ).toBeVisible();
  await expect(page.getByText("1234 5678-90")).toHaveCount(0);

  const viewer = await context.newPage();
  await viewer.goto(link);
  const pay = viewer.getByRole("region", { name: "Pay Ayu" });
  await expect(pay.getByText("BCA")).toBeVisible();
  await expect(pay.getByText("1234 5678-90")).toBeVisible();
  await expect(pay.getByText("Account name: Ayu P")).toBeVisible();
  // Budi receives nothing, so there is no "Pay Budi".
  await expect(viewer.getByRole("region", { name: "Pay Budi" })).toHaveCount(0);

  const copy = pay.getByRole("button", { name: "Copy BCA number" });
  await copy.click();
  if (browserName === "chromium") {
    await expect(copy).toContainText("Copied");
    expect(await viewer.evaluate(() => navigator.clipboard.readText())).toBe(
      "1234567890",
    );
  }
  await expect(
    viewer.getByRole("button", { name: "Copy amount Budi pays Ayu" }),
  ).toBeVisible();
});

/** Review fix: a receipt total that doesn't match makes the link "not final" too. */
test("view page says not final while the receipt total doesn't match", async ({
  page,
  context,
}) => {
  const link = await publishWithPayTo(page);
  await page.goto("/bill/extras");
  await page.getByLabel("Total on receipt (IDR)").fill("40.001");
  await page.getByLabel("Total on receipt (IDR)").blur();
  await page.goto("/bill/summary");
  await expect(page.getByText("not final yet")).toBeVisible();
  await page.goto("/bill/share");
  await expect(page.getByText(/You changed the bill/)).toBeVisible();
  await page.getByRole("button", { name: "Update link" }).click();
  await expect(page.getByText("Link updated.")).toBeVisible();

  const viewer = await context.newPage();
  await viewer.goto(link);
  const settle = viewer.getByRole("region", { name: "Who pays whom" });
  await expect(settle.getByText("not final yet")).toBeVisible();
  await expect(viewer.getByText(/doesn't match the receipt yet/)).toBeVisible();
});

/** Review fix: without the clipboard API, Copy still copies the plain number. */
test("copy falls back to the plain number when the clipboard API fails", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Only Chrome lets the test read the clipboard",
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const link = await publishWithPayTo(page);

  const viewer = await context.newPage();
  await viewer.addInitScript(() => {
    navigator.clipboard.writeText = () =>
      Promise.reject(new DOMException("blocked", "NotAllowedError"));
  });
  await viewer.goto(link);
  const copy = viewer
    .getByRole("region", { name: "Pay Ayu" })
    .getByRole("button", { name: "Copy BCA number" });
  await copy.click();
  await expect(copy).toContainText("Copied");
  expect(await viewer.evaluate(() => navigator.clipboard.readText())).toBe(
    "1234567890",
  );
});
