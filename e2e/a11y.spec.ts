import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WORKED_DRAFT } from "./fixtures/scan";
import {
  addItem,
  addPeople,
  createLink,
  openPayTo,
  preview,
  setTitle,
  toItems,
  toPayments,
} from "./helpers";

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

for (const scheme of ["light", "dark"] as const) {
  test(`accessibility, ${scheme} mode`, async ({ page, context }) => {
    // About 35 scans in one journey: WebKit on CI needs more than a minute.
    test.setTimeout(150_000);
    found.length = 0;
    // Animations would make contrast checks read half-faded colors.
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });

    await page.goto("/");
    await scan(page, "home (empty)");

    await page.getByRole("button", { name: "Type it in" }).click();
    await expect(page).toHaveURL(/\/bill\/setup$/);
    await scan(page, "setup (empty)");
    await setTitle(page, "Dinner");
    await addPeople(page, "Ayu", "Budi", "Citra", "Dewi", "Eka");
    await scan(page, "setup");
    await page.getByRole("button", { name: /^Bill details/ }).click();
    await scan(page, "details sheet");
    await page.getByRole("button", { name: /^Currency/ }).click();
    await scan(page, "currency sheet");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Edit Ayu/ }).click();
    await scan(page, "person sheet");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove" })
      .click();
    await scan(page, "remove person");
    await page.getByRole("button", { name: "Keep Ayu" }).click();

    await toItems(page);
    await scan(page, "items (empty)");
    await addItem(page, "Nasi", "40.000");
    await scan(page, "items (unassigned warning)");
    await page.getByRole("button", { name: "All had Nasi" }).click();
    await page.getByRole("button", { name: "Add item" }).click();
    await scan(page, "add-item sheet");
    await page.keyboard.press("Escape");

    await toPayments(page);
    await page.getByRole("button", { name: /^Tax & service/ }).click();
    await scan(page, "charge sheet");
    await page.getByLabel("Percent (%)").fill("10");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("dialog", { name: "Tax & service" }),
    ).toBeVisible();
    await scan(page, "charge list");
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: /^Discounts/ }).click();
    await scan(page, "discount sheet");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Receipt total/ }).click();
    await scan(page, "receipt total sheet");
    await page.keyboard.press("Escape");
    // Payment details, so the sheet and the link's payment rows get scanned.
    const details = await openPayTo(page, "Ayu");
    await details.getByLabel("Bank or e-wallet").fill("BCA");
    await details.getByLabel("Account or phone number").fill("12ab");
    await details.getByLabel("Account or phone number").blur();
    await scan(page, "payment sheet (error)");
    await details.getByLabel("Account or phone number").fill("1234567890");
    await details.getByRole("button", { name: "Save" }).click();
    await scan(page, "who paid");
    await page.getByRole("button", { name: "Several people" }).click();
    await page.getByLabel("Budi paid").fill("1.000");
    await scan(page, "who paid (several, too much)");
    await page.getByLabel("Ayu paid").fill("1.000");
    await scan(page, "who paid (several, short)");
    await page.goto("/bill/summary");
    await expect(
      page.getByRole("heading", { level: 1, name: "Almost there" }),
    ).toBeVisible();
    await scan(page, "summary (payments off)");
    await page.getByRole("link", { name: "Fix payments" }).click();
    await page.getByRole("button", { name: "One person" }).click();

    await page.getByRole("link", { name: "Next: summary" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /damage!/ }),
    ).toBeVisible();
    await scan(page, "summary");
    for (const n of ["Budi", "Citra", "Dewi", "Eka"])
      await page
        .getByRole("button", { name: `Mark paid: ${n} to Ayu` })
        .click();
    await expect(
      page.getByRole("heading", { level: 1, name: "All settled!" }),
    ).toBeVisible();
    await scan(page, "summary (all paid)");
    await page.getByRole("button", { name: "Mark paid: Budi to Ayu" }).click();

    await page.getByRole("link", { name: "Next: share" }).click();
    await expect(preview(page)).toBeVisible({ timeout: 15_000 });
    await scan(page, "share (before link)");
    const link = await createLink(page);
    await scan(page, "share (with link)");

    await page.getByRole("button", { name: "Turn off link" }).click();
    await scan(page, "turn off link");
    await page.getByRole("button", { name: "Keep it on" }).click();

    const viewer = await context.newPage();
    await viewer.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await viewer.goto(link);
    // Open every card, so the payment rows are checked too.
    for (const s of await viewer.locator("summary").all()) await s.click();
    await scan(viewer, "public view page");
    await viewer.goto("/b/AAAAAAAAAA");
    await scan(viewer, "unavailable page");

    await page.goto("/friends");
    await scan(page, "friends");
    await page.goto("/offline");
    await scan(page, "offline page");
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "More for Dinner" }),
    ).toBeVisible();
    await scan(page, "home (with a bill)");
    await page.getByRole("button", { name: "More for Dinner" }).click();
    await scan(page, "bill menu");
    await page.getByRole("button", { name: "Delete bill" }).click();
    await scan(page, "delete bill");
    expect(found).toEqual([]);
  });
}

/** One unsure row (yellow) and one row without a name (red). */
const DRAFT = {
  ...WORKED_DRAFT,
  items: [{ name: "", quantity: 1, unitPrice: 50000 }, ...WORKED_DRAFT.items],
};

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
        await route.fulfill({ status: 200, json: { draft: DRAFT } });
      }
    });

    await page.goto("/");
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
    await expect(page.getByText("Fix the red rows to continue")).toBeVisible();
    await page.getByRole("button", { name: /^Bill details/ }).click();
    await scan(page, "scan details sheet");
    expect(found).toEqual([]);
  });
}
