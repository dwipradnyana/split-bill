import { expect, test, type Page } from "@playwright/test";

/**
 * Performance budget (NFR-7): on a slow phone (4x slower CPU, slow 4G) the
 * app's first load paints its largest content within 2.5 s, and the public
 * bill page within 1.5 s. Runs in Chromium only, which can throttle.
 */
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "needs CDP throttling",
);

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    w.__lcp = 0;
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const shift = e as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!shift.hadRecentInput) w.__cls += shift.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

async function metrics(page: Page) {
  await page.waitForTimeout(3000);
  return page.evaluate(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    return { lcp: Math.round(w.__lcp), cls: w.__cls };
  });
}

test("home loads fast on a slow phone", async ({ page }) => {
  await throttle(page);
  await page.goto("/");
  const { lcp, cls } = await metrics(page);
  expect(lcp, `LCP ${lcp} ms`).toBeGreaterThan(0);
  expect(lcp, `LCP ${lcp} ms`).toBeLessThan(2500);
  expect(cls, `CLS ${cls}`).toBeLessThan(0.1);
});

test("public bill page loads fast on a slow phone", async ({
  page,
  request,
}) => {
  const res = await request.post("/api/bills", {
    // Its own caller, so other tests can't use up its publish limit (10/hour).
    headers: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    data: {
      title: "Dinner",
      date: "2026-11-22",
      currency: "IDR",
      people: [
        { id: "a", name: "Ayu" },
        { id: "b", name: "Budi" },
      ],
      items: [
        {
          id: "i",
          name: "Nasi",
          unitPrice: 40000,
          quantity: 1,
          assignedTo: ["a", "b"],
        },
      ],
      charges: [],
      discounts: [],
      payers: [{ personId: "a", amount: 40000 }],
      taxOnSubtotalOnly: false,
    },
  });
  expect(res.status()).toBe(201);
  const { slug } = await res.json();

  await throttle(page);
  await page.goto(`/b/${slug}`);
  const { lcp, cls } = await metrics(page);
  expect(lcp, `LCP ${lcp} ms`).toBeGreaterThan(0);
  expect(lcp, `LCP ${lcp} ms`).toBeLessThan(1500);
  expect(cls, `CLS ${cls}`).toBeLessThan(0.1);
});
