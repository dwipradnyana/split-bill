import { expect, test, type Page } from "@playwright/test";
import {
  addItem,
  addPeople,
  createLink,
  newBill,
  openPayTo,
  preview,
  setReceiptTotal,
  setTitle,
  toItems,
  toPayments,
} from "./helpers";

/** Phase 4 done-when: publish → open link → edit → update → unpublish. */
test("publish a bill, update it, then unpublish", async ({ page, context }) => {
  await newBill(page);
  await setTitle(page, "Dinner at Warung X");
  await addPeople(page, "Ayu", "Budi");
  await toItems(page);
  await addItem(page, "Nasi", "40.000", "All");
  await page.goto("/bill/share");
  // Publish (FR-26): optional, with a privacy note.
  await expect(page.getByText("Want a link too?")).toBeVisible();
  await expect(page.getByText(/read-only copy for 90 days/)).toBeVisible();
  const link = await createLink(page);
  const panel = page.getByRole("region", { name: "Bill link" });
  await expect(panel.getByText(/^For friends · Works until/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Turn off link" }),
  ).toBeVisible();

  // Friends open the read-only page (FR-27, FR-28, NFR-11).
  const viewer = await context.newPage();
  await viewer.goto(link);
  await expect(
    viewer.getByRole("heading", { level: 1, name: "Dinner at Warung X" }),
  ).toBeVisible();
  await expect(viewer.getByText("IDR 40,000").first()).toBeVisible();
  await expect(
    viewer.getByRole("heading", { name: "Tap your name" }),
  ).toBeVisible();
  for (const n of ["Ayu", "Budi"])
    await expect(
      viewer.locator("details").filter({ hasText: n }).first(),
    ).toBeVisible();
  await expect(
    viewer.getByText(
      "Pay each other directly; Split Bill never handles money.",
    ),
  ).toBeVisible();
  await expect(viewer.getByText(/^Updated .* Link works until/)).toBeVisible();
  await expect(viewer.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  // No editing controls (FR-28); Copy buttons are the only buttons.
  await expect(
    viewer.getByRole("button").filter({ hasNotText: "Copy" }),
  ).toHaveCount(0);

  // Home says how far along it is (FR-36). Edit, then update the link (FR-29).
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /^Dinner at Warung X/ }),
  ).toContainText("Shared 0 of 1 paid");
  await page.getByRole("button", { name: /^Dinner at Warung X/ }).click();
  // Opening the bill moves to its step; let that finish before jumping.
  await expect(page).toHaveURL(/\/bill\/summary$/);
  await page.goto("/bill/items");
  await addItem(page, "Teh", "10.000", "All");
  await page.goto("/bill/share");
  await expect(
    page.getByText(
      "You changed the bill after sharing. Update the link, then share the new image.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Update link" }).click();
  await expect(page.getByText("Link updated")).toBeVisible();
  await expect(page.getByText(/You changed the bill/)).toBeHidden();

  await viewer.reload();
  await expect(viewer.getByText("IDR 50,000").first()).toBeVisible();

  // Only the owner can change it (FR-38).
  const slug = link.split("/").pop();
  const noToken = await page.request.put(`/api/bills/${slug}`, { data: {} });
  expect(noToken.status()).toBe(401);

  // Unpublish (FR-30, FR-31b).
  await page.getByRole("button", { name: "Turn off link" }).click();
  const confirm = page.getByRole("dialog", { name: "Turn off the link?" });
  await confirm.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("Bill link turned off")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create bill link" }),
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
  await newBill(page);
  await setTitle(page, "Lunch");
  await addPeople(page, "Ayu", "Budi");
  await toItems(page);
  await addItem(page, "Nasi", "40.000", "All");
  await toPayments(page);

  const details = await openPayTo(page, "Ayu");
  await details.getByLabel("Bank or e-wallet").fill("BCA");
  await details.getByLabel("Account or phone number").fill("1234 5678-90");
  await details.getByLabel("Account name (optional)").fill("Ayu P");
  await expect(
    details.getByText("Shown only on the bill link, never on the image."),
  ).toBeVisible();
  await details.getByRole("button", { name: "Save" }).click();
  await expect(details).toBeHidden();

  await page.goto("/bill/share");
  return createLink(page);
}

/** A person's card on the link, opened with a tap. */
async function openCard(viewer: Page, name: string) {
  const card = viewer.getByRole("article").filter({ hasText: name }).first();
  await card.locator("summary").click();
  return card;
}

/** Payment-info design: owner adds payment details and marks a transfer paid. */
test("owner adds payment details and marks a transfer paid", async ({
  page,
  context,
}) => {
  const link = await publishWithPayTo(page);
  await page.goto("/bill/summary");
  const toggle = page.getByRole("button", { name: "Mark paid: Budi to Ayu" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  const budi = page.getByRole("article").filter({ hasText: "Budi" });
  await expect(budi).toContainText("Owes 20,000");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 of 1 paid")).toBeVisible();
  await expect(budi).toContainText("All settled");
  await expect(budi).not.toContainText("Owes");
  await expect(page.getByText(/link wasn't updated/)).toBeHidden();

  const viewer = await context.newPage();
  await viewer.goto(link);
  const card = await openCard(viewer, "Budi");
  await expect(card).toContainText("Paid Ayu ✓");
  await expect(card.getByRole("button", { name: /^Copy/ })).toHaveCount(0);
});

test("paid toggle offline keeps the mark and shows the notice", async ({
  page,
  context,
}) => {
  await publishWithPayTo(page);
  await page.goto("/bill/summary");
  const toggle = page.getByRole("button", { name: "Mark paid: Budi to Ayu" });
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
  await expect(preview(page)).toBeVisible();
  await expect(page.getByText("1234 5678-90")).toHaveCount(0);

  const viewer = await context.newPage();
  await viewer.goto(link);
  // The account is inside the card of whoever has to pay.
  await expect(viewer.getByText("1234 5678-90")).toBeHidden();
  const pay = await openCard(viewer, "Budi");
  await expect(pay).toContainText("Pay Ayu");
  await expect(pay.getByText("Amount for Ayu")).toBeVisible();
  await expect(pay.getByText("BCA · Ayu P")).toBeVisible();
  await expect(pay.getByText("1234 5678-90")).toBeVisible();
  // Ayu pays nobody, so there is nothing to copy there.
  const ayu = await openCard(viewer, "Gets back");
  await expect(ayu.getByRole("button", { name: /^Copy/ })).toHaveCount(0);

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
  await setReceiptTotal(page, "40.001");
  await page.goto("/bill/summary");
  await expect(page.getByText("not final yet")).toBeVisible();
  await page.goto("/bill/share");
  await expect(page.getByText(/You changed the bill/)).toBeVisible();
  await page.getByRole("button", { name: "Update link" }).click();
  await expect(page.getByText("Link updated")).toBeVisible();

  const viewer = await context.newPage();
  await viewer.goto(link);
  await expect(viewer.getByText(/doesn't match the receipt/)).toBeVisible();
  const card = await openCard(viewer, "Budi");
  await expect(card).toContainText("Share so far");
  await expect(card.getByRole("button", { name: /^Copy/ })).toHaveCount(0);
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
  const pay = await openCard(viewer, "Budi");
  const copy = pay.getByRole("button", { name: "Copy BCA number" });
  await copy.click();
  await expect(copy).toContainText("Copied");
  expect(await viewer.evaluate(() => navigator.clipboard.readText())).toBe(
    "1234567890",
  );
});
