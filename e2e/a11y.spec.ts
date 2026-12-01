import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WORKED_DRAFT } from "./fixtures/scan";

/** WCAG 2.1 AA checks (NFR-14) on every screen, light and dark. */
const found: string[] = [];

async function scan(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // The Next.js dev/error overlay isn't part of the app.
    .exclude("nextjs-portal")
    .analyze();
  const summary = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
  found.push(...summary.map((m) => `[${where}] ${m}`));
}

async function addItem(page: Page, name: string, price: string) {
  await page.getByRole("button", { name: "Add item" }).click();
  const sheet = page.getByRole("dialog", { name: "Add item" });
  await sheet.getByLabel("Item name").fill(name);
  await sheet.getByLabel(/Price each/).fill(price);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
}

for (const scheme of ["light", "dark"] as const) {
  test(`accessibility, ${scheme} mode`, async ({ page, context }) => {
    found.length = 0;
    // Animations would make contrast checks read half-faded colors.
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });

    await page.goto("/");
    await scan(page, "home (empty)");

    await page.getByRole("link", { name: /Start a new bill/ }).click();
    await scan(page, "start");
    await page.getByRole("button", { name: /Type it in/ }).click();
    await page.getByLabel("Title (optional)").fill("Dinner");
    for (const n of ["Ayu", "Budi"]) {
      await page.getByPlaceholder("Add someone…").fill(n);
      await page.getByRole("button", { name: "Add person" }).click();
    }
    await scan(page, "setup");

    await page.getByRole("link", { name: "Next: items" }).click();
    await scan(page, "items (empty)");
    await addItem(page, "Nasi", "40.000");
    await scan(page, "items (unassigned warning)");
    await page.getByRole("button", { name: "Everyone" }).click();
    await page.getByRole("button", { name: "Add item" }).click();
    await scan(page, "add-item sheet");
    await page.keyboard.press("Escape");

    await page.getByRole("link", { name: "Next: extras & who paid" }).click();
    await page.getByRole("button", { name: "Add tax or service" }).click();
    await scan(page, "charge sheet");
    await page.keyboard.press("Escape");
    // Payment details, so the editor and the view page's "Pay Ayu" get scanned.
    const details = page.getByRole("group", { name: "Where to pay Ayu" });
    await details.getByRole("button", { name: "Add bank or e-wallet" }).click();
    await details.getByLabel("Bank or e-wallet").fill("BCA");
    await details.getByLabel("Account / phone number").fill("1234567890");
    await details.getByLabel("Account / phone number").blur();
    await scan(page, "extras");

    await page.getByRole("link", { name: "Next: summary" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /damage!/ }),
    ).toBeVisible();
    await scan(page, "summary");

    await page.getByRole("link", { name: "Next: share" }).click();
    await expect(
      page.getByRole("img", { name: "Bill image preview" }),
    ).toBeVisible({ timeout: 15_000 });
    await scan(page, "share (before link)");
    await page.getByRole("button", { name: "Create view link" }).click();
    const link = await page
      .getByRole("region", { name: "View link" })
      .getByText(/\/b\/[0-9A-Za-z]{10}$/)
      .textContent();
    await scan(page, "share (with link)");

    const viewer = await context.newPage();
    await viewer.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await viewer.goto(link!.trim());
    await scan(viewer, "public view page");
    await viewer.goto("/b/AAAAAAAAAA");
    await scan(viewer, "unavailable page");

    await page.goto("/friends");
    await scan(page, "friends");
    await page.goto("/offline");
    await scan(page, "offline page");
    await page.goto("/");
    await scan(page, "home (with a bill)");
    expect(found).toEqual([]);
  });
}

/** The receipt scan screens (FR-44, FR-45, FR-51), with /api/scan faked. */
for (const scheme of ["light", "dark"] as const) {
  test(`accessibility, receipt scan, ${scheme} mode`, async ({ page }) => {
    found.length = 0;
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    let calls = 0;
    await page.route("**/api/scan", async (route) => {
      calls += 1;
      if (calls === 1) {
        await held;
        await route.fulfill({ status: 503, json: { error: "scan_error" } });
      } else {
        await route.fulfill({ status: 200, json: { draft: WORKED_DRAFT } });
      }
    });

    await page.goto("/new");
    await page.getByRole("button", { name: "How it works" }).click();
    await scan(page, "scan privacy sheet");
    await page.keyboard.press("Escape");

    await page.locator("#scan-photo").setInputFiles("e2e/fixtures/receipt.jpg");
    await expect(page.getByText("Reading the receipt…")).toBeVisible();
    await scan(page, "scan reading");
    release();
    await expect(
      page.getByRole("heading", { name: "Scanning isn't working right now" }),
    ).toBeVisible();
    await scan(page, "scan error");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("heading", { name: "Check what I read" }),
    ).toBeVisible();
    await scan(page, "scan review");
    await page.getByLabel("Unit price in IDR, row 1").fill("abc");
    await scan(page, "scan review (bad row)");
    expect(found).toEqual([]);
  });
}
