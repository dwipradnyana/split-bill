import { expect, test, type Page, type Route } from "@playwright/test";
import { WORKED_DRAFT } from "./fixtures/scan";

/**
 * Receipt scan (FR-41 – FR-51). The real Gemini call is replaced by a fake
 * /api/scan answer, so these tests need no API key and no internet; the
 * server side is covered by unit tests.
 */

const PHOTO = "e2e/fixtures/receipt.jpg";

const answer = (status: number, body: unknown) => (route: Route) =>
  route.fulfill({ status, json: body });

async function openStart(page: Page) {
  await page.goto("/new");
  await expect(
    page.getByRole("heading", { level: 1, name: /How do you want/ }),
  ).toBeVisible();
}

async function choosePhoto(page: Page) {
  await page.locator("#scan-photo").setInputFiles(PHOTO);
}

test("scan, review, fix and continue to Setup (FR-45 – FR-47)", async ({
  page,
}) => {
  const bodies: { type: string | null; size: number }[] = [];
  await page.route("**/api/scan", async (route) => {
    const req = route.request();
    bodies.push({
      type: req.headers()["content-type"] ?? null,
      size: req.postDataBuffer()?.byteLength ?? 0,
    });
    await answer(200, { draft: WORKED_DRAFT })(route);
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await choosePhoto(page);

  await expect(
    page.getByRole("heading", { level: 1, name: "Check what I read" }),
  ).toBeVisible();
  expect(bodies[0].type).toBe("image/jpeg");
  expect(bodies[0].size).toBeGreaterThan(0);

  await expect(
    page.getByLabel("Restaurant · becomes the bill title"),
  ).toHaveValue("Warung X");
  await expect(page.getByLabel(/^Item name, row/)).toHaveCount(4);
  await expect(
    page.getByText("Not sure about the quantity. Please check."),
  ).toBeVisible();
  await expect(page.getByText("✓ Matches the receipt.")).toBeVisible();

  // Removing an item shows how far off the printed total is (FR-46).
  await page.getByRole("button", { name: "Remove Sate" }).click();
  await expect(
    page.getByText(/40[.,]000 lower than the receipt/),
  ).toBeVisible();

  // A bad price blocks Continue and says why.
  await page.getByLabel("Unit price in IDR, row 1").fill("abc");
  await expect(
    page.getByText("Fix the highlighted rows to continue"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Looks right, continue" }),
  ).toBeDisabled();
  await page.getByLabel("Unit price in IDR, row 1").fill("50.000");

  // Discard goes back to Start with nothing saved.
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /How do you want/ }),
  ).toBeVisible();

  await choosePhoto(page);
  await page.getByRole("button", { name: "Add a row" }).click();
  await page.getByLabel("Item name, row 5").fill("Kerupuk");
  await page.getByLabel("Unit price in IDR, row 5").fill("5000");
  await page.getByRole("button", { name: "Looks right, continue" }).click();

  await expect(page).toHaveURL(/\/bill\/setup$/);
  await expect(page.getByLabel("Title (optional)")).toHaveValue("Warung X");
  await expect(
    page.getByText(
      "From your receipt: title, 5 items, tax and service are filled in.",
    ),
  ).toBeVisible();

  for (const name of ["Ayu", "Budi"]) {
    await page.getByPlaceholder("Add someone…").fill(name);
    await page.getByRole("button", { name: "Add person" }).click();
  }
  await expect(page.getByText(/From your receipt/)).toBeHidden();
  await page.getByRole("link", { name: "Next: items" }).click();
  await expect(
    page.getByText("5 items need someone. Tap who had them."),
  ).toBeVisible();
});

const failures: [string, (route: Route) => Promise<void>, string, boolean][] = [
  [
    "unreadable",
    answer(422, { error: "unreadable" }),
    "Bill couldn't read that one",
    true,
  ],
  ["no items", answer(422, { error: "no_items" }), "No items found", true],
  [
    "service down",
    answer(503, { error: "scan_error" }),
    "Scanning isn't working right now",
    true,
  ],
  [
    "too many scans",
    answer(429, { error: "rate_limited" }),
    "Lots of scans just now",
    true,
  ],
  [
    "daily limit",
    answer(429, { error: "daily_limit" }),
    "Scans are resting for today",
    false,
  ],
  [
    "offline",
    (route) => route.abort("internetdisconnected"),
    "No connection",
    true,
  ],
];

for (const [name, handler, title, canRetry] of failures) {
  test(`scan failure: ${name} (FR-51)`, async ({ page }) => {
    await page.route("**/api/scan", handler);
    await openStart(page);
    await choosePhoto(page);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await expect(
      page.getByText("Nothing was added to your bill"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Try (again|another photo)$/ }),
    ).toHaveCount(canRetry ? 1 : 0);
    await page.getByRole("button", { name: "Type it in instead" }).click();
    await expect(page).toHaveURL(/\/bill\/setup$/);
    await expect(page.getByLabel("Title (optional)")).toHaveValue("");
  });
}

test("Try again resends the same photo without a new pick", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/scan", async (route) => {
    calls += 1;
    await (
      calls === 1
        ? answer(503, { error: "scan_error" })
        : answer(200, { draft: WORKED_DRAFT })
    )(route);
  });
  await openStart(page);
  await choosePhoto(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Check what I read" }),
  ).toBeVisible();
  expect(calls).toBe(2);
});

test("Cancel stops the scan; a late answer is ignored (FR-44)", async ({
  page,
}) => {
  let release!: () => void;
  const late = new Promise<void>((r) => (release = r));
  await page.route("**/api/scan", async (route) => {
    await late;
    await route
      .fulfill({ status: 200, json: { draft: WORKED_DRAFT } })
      .catch(() => undefined);
  });
  await openStart(page);
  await choosePhoto(page);
  await expect(page.getByText("Reading the receipt…")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /How do you want/ }),
  ).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(
    page.getByRole("heading", { name: "Check what I read" }),
  ).toHaveCount(0);
});

test("warns when the receipt currency differs from the last one (FR-48)", async ({
  page,
}) => {
  await page.route(
    "**/api/scan",
    answer(200, {
      draft: {
        ...WORKED_DRAFT,
        currency: "USD",
        items: [{ name: "Burger", quantity: 2, unitPrice: 1250 }],
        service: null,
        tax: null,
        total: 2500,
      },
    }),
  );
  await openStart(page);
  await choosePhoto(page);
  await expect(
    page.getByText(
      "This receipt looks like USD, but your last bills used IDR. Pick the currency on the next screen. Amounts won't be converted.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Unit price in USD, row 1")).toHaveValue(
    "12.50",
  );
});

test("the privacy note explains where the photo goes (FR-49)", async ({
  page,
}) => {
  await openStart(page);
  await expect(
    page.getByText(/Your photo goes to our server and to Google/),
  ).toBeVisible();
  await page.getByRole("button", { name: "How it works" }).click();
  const sheet = page.getByRole("dialog", { name: "How scanning works" });
  await expect(sheet.getByText(/Google's free tier may use/)).toBeVisible();
});

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const length = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: buf.readUInt16BE(i + 5),
        width: buf.readUInt16BE(i + 7),
      };
    }
    i += 2 + length;
  }
  return null;
}

test("a big photo is shrunk to a small JPEG before upload (FR-42)", async ({
  page,
}) => {
  const uploads: Buffer[] = [];
  await page.route("**/api/scan", async (route) => {
    uploads.push(route.request().postDataBuffer() ?? Buffer.alloc(0));
    await route.fulfill({ status: 503, json: { error: "scan_error" } });
  });
  await openStart(page);
  await page
    .locator("#scan-photo")
    .setInputFiles("e2e/fixtures/receipt-large.jpg");
  await expect(
    page.getByRole("heading", { name: "Scanning isn't working right now" }),
  ).toBeVisible();

  const first = uploads[0];
  expect(first.byteLength).toBeLessThan(1.5 * 1024 * 1024);
  expect(jpegSize(first)).toEqual({ width: 1200, height: 1600 });

  // "Try again" sends exactly the same prepared photo (FR-51).
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.poll(() => uploads.length).toBe(2);
  expect(uploads[1].equals(first)).toBe(true);
});

test("a file the browser can't open shows 'couldn't read' (FR-51)", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/scan", async (route) => {
    calls += 1;
    await route.fulfill({ status: 200, json: { draft: WORKED_DRAFT } });
  });
  await openStart(page);
  await page
    .locator("#scan-photo")
    .setInputFiles("e2e/fixtures/not-a-photo.jpg");
  await expect(
    page.getByRole("heading", { name: "Bill couldn't read that one" }),
  ).toBeVisible();
  expect(calls).toBe(0);
});

test("a double tap on Continue makes one bill, not two", async ({ page }) => {
  await page.route("**/api/scan", answer(200, { draft: WORKED_DRAFT }));
  await openStart(page);
  await choosePhoto(page);
  await page.getByRole("button", { name: "Looks right, continue" }).dblclick();
  await expect(page).toHaveURL(/\/bill\/setup$/);
  await page.getByPlaceholder("Add someone…").fill("Ayu");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page.getByRole("button", { name: /^Warung X/ })).toHaveCount(1);
});

test("leaving the screen mid-scan stops the request", async ({ page }) => {
  await page.route("**/api/scan", () => new Promise<void>(() => {}));
  const failed = page.waitForEvent("requestfailed", (r) =>
    r.url().endsWith("/api/scan"),
  );
  await page.goto("/");
  await page.getByRole("link", { name: /Start a new bill/ }).click();
  await choosePhoto(page);
  await expect(page.getByText("Reading the receipt…")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await failed;
});
