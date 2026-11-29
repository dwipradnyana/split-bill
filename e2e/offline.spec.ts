import { expect, test, type Page } from "@playwright/test";

/**
 * Offline support (NFR-4, v1.1): after one online visit, the service worker
 * lets the app open and the editor work with no connection. Other specs
 * block service workers so their `page.route` fakes keep working.
 */
test.use({ serviceWorkers: "allow" });

/** Opens Home and waits until the service worker controls the page. */
async function ready(page: Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => navigator.serviceWorker?.controller != null,
    undefined,
    { timeout: 30_000 },
  );
}

test("the app opens and the editor works with no connection (NFR-4)", async ({
  page,
  context,
}) => {
  await ready(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 1, name: /Split it\s*with Bill/ }),
    ).toBeVisible();

    await page.getByRole("link", { name: /Start a new bill/ }).click();
    await page.getByRole("button", { name: /Type it in/ }).click();
    await expect(page).toHaveURL(/\/bill\/setup$/);
    for (const name of ["Ayu", "Budi"]) {
      await page.getByPlaceholder("Add someone…").fill(name);
      await page.getByRole("button", { name: "Add person" }).click();
    }
    await page.getByRole("link", { name: "Next: items" }).click();
    await expect(page).toHaveURL(/\/bill\/items$/);

    await page.getByRole("button", { name: "Add item" }).click();
    const sheet = page.getByRole("dialog", { name: "Add item" });
    await sheet.getByLabel("Item name").fill("Nasi");
    await sheet.getByLabel(/Price each/).fill("50000");
    await sheet.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Everyone" }).click();

    await page.getByRole("link", { name: "Next: extras & who paid" }).click();
    await page.getByRole("link", { name: "Next: summary" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /Here's the\s*damage!/ }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("article").filter({ hasText: "Ayu" }).first(),
    ).toBeVisible();

    // The image is made on the phone, so Share works offline too.
    await page.getByRole("link", { name: "Next: share" }).click();
    await expect(
      page.getByRole("img", { name: "Bill image preview" }),
    ).toBeVisible({ timeout: 15_000 });
  } finally {
    await context.setOffline(false);
  }
});

test("published links and unknown pages show the offline page", async ({
  page,
  context,
}) => {
  await ready(page);
  await context.setOffline(true);
  try {
    for (const path of ["/b/some-slug", "/nope"]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: "You're offline" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Go to home" }),
      ).toHaveAttribute("href", "/");
    }
  } finally {
    await context.setOffline(false);
  }
});

// Asked of the real server, not a page.route fake: outside Chrome,
// Playwright can't fake requests from a page a service worker controls.
test("the worker passes API calls straight to the server", async ({ page }) => {
  await ready(page);
  const answer = await page.evaluate(async () => {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "not a photo",
    });
    return {
      status: res.status,
      cache: res.headers.get("cache-control"),
      body: await res.json(),
    };
  });
  // 415 with a Gemini key, 503 without one: either way the server answered.
  expect([415, 503]).toContain(answer.status);
  expect(["bad_type", "scan_unavailable"]).toContain(answer.body.error);
  expect(answer.cache).toContain("no-store");
});

test("the worker script is served fresh", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-type"]).toContain("javascript");
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(await res.text()).toContain("splitbill-");
});
