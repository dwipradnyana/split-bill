import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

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
    await scan(page, "extras");

    await page.getByRole("link", { name: "Next: summary" }).click();
    await page
      .getByRole("group")
      .first()
      .evaluate(() => undefined)
      .catch(() => undefined);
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
    await page.goto("/");
    await scan(page, "home (with a bill)");
    expect(found).toEqual([]);
  });
}
