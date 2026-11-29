# Offline Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The installed app opens and the whole editor works with no connection (v1.1, NFR-4). Publishing and scanning still need a connection and say so.

**Architecture:** A hand-written service worker, no dependency (like the Gemini module). Its source lives in a TypeScript module as a string, so unit tests run the real script against fake `caches`/`fetch`. A static route `/sw.js` serves it with a build version baked in. Each deploy installs a new worker that precaches the app's pages plus the `/_next/static` files they reference into `splitbill-<version>`, then deletes older caches. Pages use network first with a cache fallback. Hashed static files use cache first. `/api`, POSTs, RSC data requests and other origins pass through untouched.

**Tech Stack:** Next.js 16.4 App Router (cacheComponents), React 19, TypeScript strict, Vitest (node), Playwright (Pixel 7, iPhone 14).

**Spec:** `docs/REQUIREMENTS.md` NFR-4, §11 v1.1, decision 10; `docs/DEVELOPMENT_PHASES.md` Phase 6 "Offline support". Next's own notes: `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` §5 and §8 (service worker headers), `offline-support.md` (its `experimental.useOffline` is **not** used: it keeps failed navigations pending until online, the opposite of what we want).

## Global Constraints

- Once loaded, editing needs no connection; publishing and scanning need one (NFR-4). Offline publish/scan keep their existing messages: `en.share`/publish `offline` "No connection. Try again when you're online." and scan "No connection". No background publish queue (ruling: "waits until a connection is back" = the owner retries; a queue is new scope).
- No new dependencies.
- All UI text in `src/i18n/en.ts` (NFR-13). WCAG AA in light and dark, checked with axe (NFR-14).
- `/b/*` (published bills) and `/api/*` are never cached by the worker (bill links are secrets, NFR-11; API answers are live).
- `/sw.js` headers: `Content-Type: application/javascript; charset=utf-8`, `Cache-Control: no-cache, no-store, must-revalidate` (Next PWA guide §8).
- The worker registers only in production builds, after the page's `load` event, so it never competes with first paint (perf budgets in `e2e/perf.spec.ts`).
- Cache names start with `splitbill-`; the worker never touches other caches.
- Before committing: `npm run check`.

## Review Focus

1. **Moving between screens offline** (a `<Link>` or `router.push` such as Home → Start → Type it in → Setup → Items). The RSC data fetch fails; Next must fall back to a full page load, which the worker serves from cache. Expected: the next screen shows, not an error. Pinned by the offline e2e journey in Task 2. If Next does not fall back by itself, rule on the smallest fix (e.g. the worker answers a failed RSC request for a cached page path with `Response.error()` so Next hard-navigates) and ledger it.
2. **A new deploy while the app is installed.** Expected: the next online visit installs the new version, and offline afterwards shows the new version consistently, never a mix. Old `splitbill-*` caches are deleted. Pinned by the install/activate unit tests in Task 1.
3. **Existing e2e tests that fake `/api/scan` with `page.route`.** A worker would hide requests from `page.route`. Expected: unchanged behaviour. Pinned by `serviceWorkers: "block"` as the Playwright default, plus one Task 2 scan test with the worker allowed.
4. **A full cache when saving (`cache.put` throws QuotaExceededError).** Expected: the page still loads from the network; nothing breaks. Pinned by a Task 1 unit test.
5. **Opening a published bill link or an unknown page offline.** Expected: a friendly "You're offline" page with a way home, not the browser's dinosaur. Pinned by Task 2 e2e.

---

### Task 1: The service worker script

**Files:**

- Create: `src/lib/offline/worker.ts`
- Test: `src/lib/offline/worker.test.ts`

**Interfaces:**

- Produces:
  - `export const APP_PAGES: readonly string[]` = `["/", "/new", "/friends", "/bill/setup", "/bill/items", "/bill/extras", "/bill/summary", "/bill/share", "/offline"]`
  - `export const APP_FILES: readonly string[]` = `["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"]`
  - `export function workerSource(version: string): string`: plain ES2020 JavaScript for a service worker, with `version`, `APP_PAGES` and `APP_FILES` inlined via `JSON.stringify`. It uses only the globals `self`, `caches`, `fetch`, `URL`, `Response`.

**Behaviour the script implements (cache name `splitbill-${version}`):**

- `install`: `skipWaiting()`, and in `waitUntil`: fetch each page in `APP_PAGES` with `{ cache: "reload" }`, then every file in `APP_FILES`. Collect `/_next/static/...` URLs from page HTML (regex `/\/_next\/static\/[^"'\s\\)]+/g`) and from any fetched `.css` (for fonts in `url(...)`). Fetch each and put everything in the cache. Any non-OK page or file rejects, so the old worker stays.
- `activate`: delete every cache whose name starts with `splitbill-` except the current one; `clients.claim()`.
- `fetch`. Do not call `respondWith` (pass through) when: method ≠ GET, other origin, path starts with `/api/`, or the request has header `RSC: 1` or `Next-Router-Prefetch`. Otherwise:
  - `request.mode === "navigate"`: network first. On OK and path in `APP_PAGES`, put a clone under the bare path (no query) and return the response. If the fetch rejects, return the cached bare path, else the cached `/offline`.
  - path starts with `/_next/static/` or is in `APP_FILES`: cache first (`caches.match`), else network, putting OK answers in the current cache.
  - anything else: pass through.
  - Every `cache.put` is wrapped so its failure never fails the response.

- [ ] **Step 1: Write the failing tests** in `worker.test.ts`. Build a small fake worker environment in the test: a `Map`-backed `caches` (`open`, `keys`, `delete`, `match` across caches, `cache.put/match` keyed by URL path), a scripted `fetch`, and a `self` with `addEventListener`, `skipWaiting`, `clients.claim`, `location.origin = "https://app.test"`. Load the script with `new Function("self", "caches", "fetch", workerSource("v2"))(...)`, then dispatch fake events whose `waitUntil`/`respondWith` capture promises. Tests:
  - `it("install stores every app page, file and the static assets they reference")`: the page HTML contains `<script src="/_next/static/chunks/a.js">` and `<link href="/_next/static/css/b.css">`; `b.css` contains `url(/_next/static/media/f.woff2)`. Expect cache `splitbill-v2` to hold all 9 pages, 4 files, `a.js`, `b.css` and `f.woff2`, and `skipWaiting` called.
  - `it("install fails when a page can't be fetched, so the old version stays")`: `/bill/items` answers 500, so the `waitUntil` promise rejects.
  - `it("activate deletes older app caches only and takes control")`: caches `splitbill-v1`, `splitbill-v2`, `other` give `splitbill-v2` and `other`; `clients.claim` called.
  - `it("pages come from the network when online and from the cache offline")`: online `/bill/items?x=1` returns the network body and caches it under `/bill/items`. Offline (fetch rejects), `/bill/items?y=2` returns the cached body. Offline `/b/abc` and `/nope` return the cached `/offline` body. `/b/abc` is never put in the cache.
  - `it("static files are served from the cache first")`: a cached `/_next/static/chunks/a.js` is returned without calling fetch; an uncached one is fetched and then stored.
  - `it("leaves API calls, POSTs, RSC requests and other sites alone")`: for each of POST `/bill/items`, GET `/api/scan`, GET `/bill/items` with header `RSC: 1`, and GET `https://other.test/x.js`, `respondWith` is not called.
  - `it("a full cache never breaks loading a page")`: `cache.put` throws `QuotaExceededError` and the online navigation still resolves to the network response.
- [ ] **Step 2: Run** `npx vitest run src/lib/offline`. Expected: FAIL, cannot find module `./worker`.
- [ ] **Step 3: Implement** `workerSource`, `APP_PAGES` and `APP_FILES` in `src/lib/offline/worker.ts` per the behaviour above. Keep the script readable, with comments inside the template; it is served as-is.
- [ ] **Step 4: Run** `npx vitest run src/lib/offline`. Expected: 7 passed. Then `npm run check`. Expected: passes.
- [ ] **Step 5: Commit** `feat(offline): service worker script with page and asset caching`.

### Task 2: Serve, register, offline page, end-to-end

**Files:**

- Create: `src/app/sw.js/route.ts`, `src/components/pwa/RegisterWorker.tsx`, `src/app/offline/page.tsx`, `e2e/offline.spec.ts`
- Modify: `next.config.ts` (env `SW_VERSION`; `/sw.js` headers), `src/app/layout.tsx` (render `<RegisterWorker />`), `src/i18n/en.ts` (`offline` block), `playwright.config.ts` (`use.serviceWorkers: "block"`), `e2e/a11y.spec.ts` (add `/offline`)

**Interfaces:**

- Consumes: `workerSource(version)`, `APP_PAGES` from Task 1.
- Produces: `GET /sw.js`; `/offline` page; `en.offline = { title: "You're offline", body: "This page needs a connection. Your bills are saved on this phone, and you can keep editing them.", home: "Go to home" }`.

- [ ] **Step 1: Write the failing e2e** `e2e/offline.spec.ts` with `test.use({ serviceWorkers: "allow" })` and a helper `ready(page)`: `goto("/")`, then `page.waitForFunction(() => navigator.serviceWorker?.controller !== null)`.
  - `test("the app opens and the editor works with no connection (NFR-4)")`: `ready`, `context.setOffline(true)`, `page.reload()`, then expect the Home h1 `/Split it\s*with Bill/`. Click "Start a new bill", then "Type it in", landing on `/bill/setup`. Add Ayu and Budi, go to "Next: items", and add item Nasi 50000 assigned to both. Go "Next: extras", then "Next: summary", and expect `/Here's the\s*damage!/`. `page.reload()` on `/bill/summary` still shows Ayu. Go back online at the end.
  - `test("published links and unknown pages show the offline page")`: `ready`, offline, `goto("/b/some-slug")`, expect h1 "You're offline" and a link "Go to home" with href "/". The same for `/nope`.
  - `test("the worker leaves the scan API to the page")`: `ready`, `page.route("**/api/scan", ...)` answering `WORKED_DRAFT` (from `./fixtures/scan`). Open `/new`, set `#scan-photo` to `e2e/fixtures/receipt.jpg`, and expect h1 "Check what I read".
  - `test("the worker script is served fresh")`: `request.get("/sw.js")` gives OK, `content-type` contains `javascript`, `cache-control` contains `no-store`, and the body contains `splitbill-`.
- [ ] **Step 2: Run** `npx playwright test e2e/offline.spec.ts`. Expected: FAIL (404 for `/sw.js`, no controller).
- [ ] **Step 3: Implement.**
  - `next.config.ts`: `env: { SW_VERSION: process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? \`local-${Date.now().toString(36)}\` }`. Add a `/sw.js`entry to`headers()` with the two headers from Global Constraints.
  - `src/app/sw.js/route.ts`: `GET` returns `new Response(workerSource(process.env.SW_VERSION ?? "dev"), { headers: { "Content-Type": "application/javascript; charset=utf-8" } })`. It must build as a static route (check `npm run build` output; if cacheComponents objects, read `node_modules/next/dist/docs` on route handlers and ledger the ruling).
  - `RegisterWorker.tsx` (`"use client"`, renders `null`): in an effect, only when `process.env.NODE_ENV === "production"` and `"serviceWorker" in navigator`, call `navigator.serviceWorker.register("/sw.js", { scope: "/" })` after `load` (immediately if `document.readyState === "complete"`). Swallow errors.
  - `src/app/offline/page.tsx`: static page in the app's V3 style (`Screen`, `BillToucan` pose "calm", h1, body, home link styled like `en.editor.goHome` in `BillProvider`), with metadata `robots: { index: false }`.
  - `playwright.config.ts`: `use.serviceWorkers: "block"`, with a comment saying why (`page.route` can't see worker requests; `offline.spec.ts` opts in).
  - `a11y.spec.ts`: include `/offline` in the light/dark axe loop.
- [ ] **Step 4: Run** `npx playwright test e2e/offline.spec.ts`. Expected: 8 passed (4 tests × 2 phones). If WebKit can't run service workers under Playwright, skip the first three tests on `browserName === "webkit"` with a one-line reason, and ledger a ruling. Then `npx playwright test`: all pass, with the perf budgets still met. Then `npm run check`.
- [ ] **Step 5: Commit** `feat(offline): register the service worker; offline page`.

### Task 3: Docs

**Files:** Modify `docs/REQUIREMENTS.md` (NFR-4: opening offline is built; §App line "no service worker yet" now describes the worker; decision 10 marked done; §11 v1.1 status "built"), `docs/DEVELOPMENT_PHASES.md` (Phase 6 offline line: built, where the code lives, and that new deploys take effect on the next online open), `README.md` (status line plus a short "Offline" section: what works offline and what needs a connection).

- [ ] **Step 1:** Make the edits above; keep the date 2026-11-29.
- [ ] **Step 2:** `npm run check`. Expected: passes (Prettier formats Markdown).
- [ ] **Step 3: Commit** `docs: offline support (v1.1) is built`.
