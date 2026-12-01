# Split Bill: Development Phases

_Based on [REQUIREMENTS.md](./REQUIREMENTS.md) v1.0 · plan drafted 2026-11-20_

The work is split into phases that each end in something you can run and check.
Phases 0–5 make up the **MVP** (§11 of the requirements). Phases 6–7 are the v1.1 and v1.2 releases.

The order is deliberate:

- The **math comes first** (Phase 1) because the editor, the image and the view page all depend on it (NFR-9).
- The **editor works fully offline/local** (Phase 2) before any server exists.
- **Sharing the image** (Phase 3) comes before the **server and view link** (Phase 4), so the core value works without a backend.

| Phase | Name                   | Main output                                 | Requirements                                     |
| ----- | ---------------------- | ------------------------------------------- | ------------------------------------------------ |
| 0     | Foundation             | Running empty app, tooling, CI              | NFR-1, NFR-5, NFR-13                             |
| 1     | Calculation engine     | Pure, fully tested split module             | FR-2, FR-10, FR-13–15, FR-17–20, FR-39–40, NFR-9 |
| 2     | Bill editor (local)    | All editing screens, saved friends, history | FR-1–19, FR-35–36, NFR-1–3                       |
| 3     | Bill image & sharing   | PNG bill card, share sheet, copy text       | FR-21–25, FR-32–34                               |
| 4     | Publishing & view link | API, storage, public read-only page, expiry | FR-26–31b, FR-37–38, NFR-6, NFR-10–12            |
| 5     | Hardening & MVP launch | A11y, performance, PWA install, deploy      | NFR-4, NFR-7–8, NFR-14                           |
| 6     | v1.1                   | Receipt scan (OCR), offline support         | §11 v1.1                                         |
| 7     | v1.2                   | Custom portions, more languages             | §11 v1.2                                         |

---

## Phase 0: Foundation

**Goal:** an empty but production-shaped app that deploys.

Tasks

- Scaffold Next.js (App Router) + React + TypeScript (strict) + Tailwind CSS.
- Tooling: ESLint, Prettier, Vitest (unit), Playwright (end-to-end, mobile viewports).
- Folder layout:
  ```
  src/
    app/            routes: /, /bill/[id]/..., /friends, /b/[slug]
    components/     shared UI
    lib/calc/       pure split engine (Phase 1)
    lib/money/      currency list, minor-unit helpers
    lib/storage/    IndexedDB wrapper
    i18n/en.ts      all UI strings (NFR-13)
  ```
- Design tokens: light/dark from system (NFR-5), mobile-first single column 360–430 px (NFR-1), sticky bottom action bar component (NFR-2).
- CI (GitHub Actions): lint, typecheck, unit tests on every push.
- Preview deploy on Vercel or Cloudflare Pages.

**Done when:** `npm run dev`, `npm test` and CI pass; a "Hello" page is live on a preview URL and looks right on a phone.

---

## Phase 1: Calculation engine

**Goal:** all money math in one pure, framework-free module with full test coverage.

Tasks

- **Money:** integer minor units only (FR-39). ISO 4217 table with decimal places (IDR 0, USD 2, JPY 0) (FR-2). Parse/format helpers.
- **Data model** (TypeScript types): `Bill`, `Person`, `Item`, `Charge`, `Discount`, `Payer`.
- **Item split:** item total = price × qty (FR-7); shared items split evenly among assigned people only (FR-10).
- **Charges & discounts:** order subtotal → discounts → service → tax; tax on (subtotal + service) by default, with a "tax on subtotal only" toggle (FR-14). Distributed in proportion to item subtotals; fixed discount optionally split equally (FR-15).
- **Rounding:** largest-remainder distribution so per-person totals add up exactly to the grand total (FR-40).
- **Payers & balances:** paid − owed (FR-19); validation that payments add up to the total (FR-18).
- **Settlement:** minimal-transfer list (FR-20). Use a greedy largest-creditor/largest-debtor match. It is optimal in the common cases and fast for 30 people.
- **Validation output:** unassigned items (FR-12), receipt-total difference (FR-16), payer mismatch (FR-18).

Tests (NFR-9)

- The §8 worked example as a golden test (A 34.650, B 34.650, C 40.425, D 51.975, total 161.700, three transfers to A).
- Shared items, "Everyone", % and fixed charges, proportional vs. equal discounts, tax-base toggle.
- Rounding: totals always equal the grand total (property-based tests with random bills).
- Multiple payers, zero-amount people, 30 people × 100 items.

**Done when:** `lib/calc` has ~100% branch coverage and no imports from React/Next.

---

## Phase 2: Bill editor (local only)

**Goal:** the owner can build a complete bill on their phone and see the summary. No server yet.

Tasks

- **Local storage layer:** IndexedDB for bills and saved friends; autosave on every change (FR-35).
- **Home** (screen 1): "New bill", recent bills with open / duplicate / delete (FR-36).
- **Setup** (screen 2): title default "Bill <date>", date, searchable currency picker with last-used default (FR-1, FR-2); add/rename/remove people with unique names and remove confirmation (FR-3).
- **Saved friends:** auto-save names (FR-4), chips sorted by frequency with type-to-filter (FR-5), **Friends** screen to rename/delete (FR-6, screen 8).
- **Items** (screen 3): add/edit/delete with numeric keypad (NFR-3), sticky running subtotal (FR-8), assignment chips + "Everyone" (FR-9, FR-11), unassigned items flagged (FR-12).
- **Charges** (screen 4): any number of tax/service/discounts, % or fixed, tax-base toggle, receipt-total check (FR-13–16).
- **Payer** (screen 5): default owner paid all; multiple payers; mismatch warning (FR-17, FR-18).
- **Summary** (screen 6): per-person cards and settlement list (FR-19, FR-20).
- Step navigation with the sticky main button (NFR-2); 44×44 px tap targets.

**Done when:** you can enter the §8 example on a phone in about 2 minutes, refresh the page, and lose nothing. Playwright covers the full flow at 375 px width.

---

## Phase 3: Bill image & sharing

**Goal:** the owner can send the bill image to WhatsApp. The view link is added in Phase 4.

Tasks

- **Bill card component:** hidden, always light theme (NFR-5), ~1080 px wide portrait (FR-21). Contents per FR-22: header, per-person sections (items with portions like "Nasi Goreng ½", subtotal, charges share, large total owed), bill totals, settlement, footer slot for the link.
- Long bills grow taller, never smaller text (FR-25).
- Render to PNG with `html-to-image`; target < 2 s for 30 people / 100 items (NFR-8).
- **Share** screen (screen 7): preview (FR-24); Share via `navigator.share({ files })` (FR-32); fallbacks Save image / Copy link / `wa.me` text (FR-33).
- **Copy as text:** WhatsApp-formatted summary with `*bold*` (FR-34).
- Sharing is blocked while items are unassigned (FR-12). No payment details anywhere (FR-23).

**Done when:** on a real iPhone (Safari) and Android (Chrome), the image arrives in a WhatsApp chat and is readable without zooming.

---

## Phase 4: Publishing & view link

**Goal:** friends can open a read-only link to the bill.

Tasks

- **Storage:** key-value or Postgres table of read-only snapshots: `slug`, `snapshot JSON`, `owner_token_hash`, `published_at`, `updated_at`, `expires_at` (NFR-10).
- **API** (3 endpoints):
  - `POST /api/bills` publish → returns slug + owner secret token (FR-26, FR-38)
  - `PUT /api/bills/:slug` update, token required, resets 90-day expiry (FR-29, FR-31)
  - `DELETE /api/bills/:slug` unpublish, token required (FR-30)
- Random slugs long enough to be unguessable (≥ 8 chars base62 plus rate limiting) (NFR-11). Store only a hash of the owner token.
- Rate limiting on publish (NFR-12).
- **View page** `/b/[slug]` (screen 9): server-rendered, same layout as the image, expandable person sections, "Last updated", "Available until <date>" (FR-27, FR-28, FR-31a). `noindex`, no cookies or tracking, Open Graph title + total for link previews (NFR-6, NFR-11).
- "This bill is no longer available" page for expired or unpublished links (FR-31b).
- **In the app:** "Shared" badge on home (FR-36), Update / Unpublish actions, "Link expires soon" note in the last 7 days with one-tap extend (FR-31a). The link goes into the image footer and the share message.
- **Expiry:** each Redis key is written with a 90-day TTL that resets on every update, so expired bills delete themselves (FR-31). No cron job needed (see decision 6).
- Editable bill stays on the device only (FR-37).

**Done when:** publish → open the link in WhatsApp's in-app browser → edit → update → the link shows the new data → unpublish → the link shows "no longer available". The view page loads in < 1.5 s (NFR-7).

---

## Phase 5: Hardening & MVP launch

**Goal:** ship the MVP.

Tasks

- Accessibility: WCAG 2.1 AA contrast, screen-reader labels, focus order (NFR-14).
- Performance: first load < 2.5 s on a mid-range phone over 4G; Lighthouse budget in CI (NFR-7).
- PWA: manifest, icons, installable (NFR-4).
- Cross-browser pass: recent iOS Safari, Android Chrome, WhatsApp in-app browser.
- Error states: offline while publishing, storage full, share cancelled.
- Security review of the API (token handling, input validation, payload size limits).
- Production deploy, custom domain, and basic error monitoring.

**Done when:** the MVP checklist in §11 is complete and the app is live on the production domain.

---

## Phase 6: v1.1

- **Receipt scan (built 2026-11-29, plan `docs/superpowers/plans/2026-11-29-receipt-scan.md`):** photo → parsed items → review screen where the owner fixes names/prices before assigning. Code: `src/lib/scan/` (reply parsing, Gemini reader, API handler, review logic, photo shrinking, client), `src/app/api/scan/route.ts`, `src/components/scan/`. Design (agreed 2026-11-22):
  - **Recognition:** Google Gemini (Flash model, free tier; decision changed 2026-11-28 from the Claude API to keep the scan free) returns structured JSON, not on-device OCR. The provider sits behind one module (NFR-9a). Output: `items[{name, qty, unitPrice}]`, tax, service charge, discount, total, currency. Prices are converted to integer minor units.
  - **Capture:** the existing "Scan the receipt" card on the Start screen (built disabled in the V3 redesign) is enabled and uses `<input type="file" accept="image/*">` (no `capture`, so the phone offers camera and gallery); the image is resized to about 1600 px in the browser before upload.
  - **Server:** `POST /api/scan` route handler keeps the API key server-side, validates payload size and type, rate limits per IP (`@upstash/ratelimit`) plus an app-wide daily cap to stay inside the free tier, and never stores the image. Env: `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-flash-lite-latest`), `SCAN_DAILY_LIMIT` (default 200).
  - **Review before use:** the review sheet (V3 Review board) shows restaurant name, date, currency and editable rows; the app compares items + extras with the printed total and flags a mismatch (reuses the FR-16 receipt-total check). "Looks right, continue" creates the bill pre-filled and opens Setup (FR-47).
  - **Privacy:** the photo is sent to the server and the model provider. Show a one-line notice on the scan button, including that the Gemini free tier may use content to improve Google products (FR-49). Manual entry always stays available as the fallback.
  - **Build order:** Items (Phase 2b) is built so scanned rows fill the same editable list; the scan itself needs the server work from Phase 4, so it can be pulled forward once the API route and rate limiting exist.
- **Offline support** (built): a hand-written service worker (`src/lib/offline/worker.ts`, served at `/sw.js` by `src/app/sw.js/route.ts`, registered by `src/components/pwa/RegisterWorker.tsx` in production) stores the app's pages and their `/_next/static` files on install. Pages are network first with the saved copy offline; build files are cache first; `/api`, `/b/*` and Next data requests are never cached. A published bill or unknown page offline shows `/offline`. Each deploy has its own cache (`splitbill-<deploy id>`), installed on the next online open; older caches are deleted. Publishing and scanning offline show their "No connection" messages; the owner retries when back online (no queue).

## Phase 7: v1.2

- **Payment details and paid status** (built 2026-12-01, FR-52 – FR-56): saved friends and bills carry up to 3 payment methods (`src/lib/bill/payment.ts`); only receivers' details are published (`toSnapshot`) and shown on the view page with Copy buttons. The owner marks settlement transfers paid on the Summary (`src/lib/bill/paid.ts`); marks are dropped when a transfer changes and are sent with the existing owner-token update. Design: `docs/superpowers/specs/2026-12-01-payment-info-and-paid-status-design.md`.
- **Sharper share image** (built): rendered at up to 2× (`src/lib/share/pixelRatio.ts`), capped at 16M pixels for iOS Safari.
- **Assign on add** (built): the Add/Edit item sheet has person chips and "Everyone".
- **Custom portions** for shared items (e.g. A ⅔, B ⅓) instead of even splits. Needs a calc-engine extension plus new tests.
- **More languages:** add locale files next to `i18n/en.ts` and a language picker.

---

## Decisions on the open questions (2026-11-20)

These are also added to the Decisions Log in [REQUIREMENTS.md](./REQUIREMENTS.md) (#10–#15).

1. **Offline in the MVP:** the MVP is _local-first_. Once the app has loaded, editing needs no connection because everything lives in IndexedDB. The app is installable (manifest). Service-worker caching, so the app also _opens_ with no connection, is v1.1. NFR-4 is reworded to match.
   _Why:_ it removes the conflict without a half-finished service worker, which is a common source of stale-cache bugs.
2. **Tax base "subtotal only"** means the subtotal **after discounts**.
   _Why:_ this is how restaurants and tax rules normally work: tax applies to what is actually charged.
3. **Service charge** is calculated on the subtotal **after discounts**, following the FR-14 order.
4. **Person names** are trimmed, inner spaces collapsed, and compared **case-insensitively** for uniqueness ("Budi" = "budi"). The name is shown as typed.
   _Why:_ it stops near-duplicates that would confuse the group.
5. **Fixed discount split equally** is shared only among people with an item subtotal above 0. A person's discount share is capped at their item subtotal, so nobody's total goes negative; any excess is spread across the others in proportion to their subtotals.
6. **Hosting and storage:** **Vercel** for hosting, **Upstash Redis** (from the Vercel Marketplace) for published bills.
   _Why:_ Next.js runs natively on Vercel. Redis keys get a native 90-day TTL (`EX`) that resets on every update, so FR-31 deletion happens automatically with **no cleanup cron job**. `@upstash/ratelimit` covers NFR-12 on the same store. (Vercel KV has been retired in favour of the Upstash integration.)
7. **Link and token format:** slugs are 10 random base62 characters (about 59 bits). The owner token is 32 random bytes; the server stores only its SHA-256 hash.

Phase 4 changes because of decision 6: the "scheduled job" task is replaced by Redis TTL, and the storage is one key per bill (`bill:<slug>` → JSON snapshot + token hash + timestamps).

## Calculation engine conventions (Phase 1, 2026-11-21)

Choices made while building `src/lib/calc` and `src/lib/money`. They don't change any requirement, but they fix details the requirements leave open.

1. **Percentages are integer basis points** (1000 = 10%, 750 = 7.5%), so rates like 7.5% or 11% work without floats.
2. **Each bill-level charge is rounded once, half up**, to a whole minor unit (e.g. tax 14.700). It is then split between people with largest-remainder rounding, so person totals add up exactly (FR-40). Ties go to the person listed first.
3. **Several taxes don't compound.** Each one is a percentage of the same base.
4. **Service is split by each person's discounted subtotal; tax by discounted subtotal + service share** (or the discounted subtotal only, with the toggle). If everything is discounted to 0 and a fixed charge remains, it is split by item subtotals instead.
5. **Discounts are applied in list order and capped at the subtotal.** Any excess is reported as an issue instead of making totals negative.
6. **Shared items** split with leftover units going to the person listed first: 10.00 / 3 → 3.34, 3.33, 3.33.
7. **Quantities are whole numbers ≥ 1.**
8. **IDR uses 0 decimals** (ISO 4217 says 2; FR-2 fixes it at 0). Every other currency follows ISO 4217.
9. **Amount input** accepts both "1.234,56" and "1,234.56". For 0-decimal currencies every "." and "," is a thousands separator ("50.000" → 50000).
10. **Settlement** is greedy (largest debtor pays largest creditor), at most n − 1 transfers, listed by payer in people order. It is held back while payments don't add up to the total or items are unassigned.
11. **Malformed bills throw** (unknown person ids, non-integer money). Problems a person can fix (unassigned items, payer or receipt mismatch, too much discount) come back as `issues`.

## Phase 2 decisions (2026-11-21)

Agreed with the owner before building the editor (also in the requirements' Decisions Log, #16–19):

1. **Design:** Version 2 "Bento" from the design canvas.
2. **Theme picker:** 8 accents and Light / Dark / System, defaulting to System (NFR-5). Text on the accent and on accent chips is derived so it always meets AA contrast (tested for every accent in both modes).
3. **No owner name.** The default payer is the first person on the bill.
4. **5-step flow:** Setup → Items → Extras & who paid → Summary → Share.

Implementation choices:

5. **Static editor routes** (`/bill/setup`, `/bill/items`, `/bill/extras`, `/bill/summary`) instead of `/bill/[id]/…`. The open bill's id is saved on the device. Bills never leave the phone, so the id doesn't need to be in the URL, and static pages need no Suspense boundaries under Cache Components and suit the v1.1 offline work.
6. **Autosave safety net:** every change is written to IndexedDB and, synchronously, to a localStorage copy. The next page load finishes any write the browser aborted on reload (seen in WebKit), so a refresh never loses the last change (FR-35).
7. **Theme without a flash:** the choice lives in localStorage and a small inline script applies it before first paint.
8. **Phase 2 ships as two PRs:** 2a (theme, storage, Home, Setup, Friends, Theme) and 2b (Items, Extras & who paid, Summary, full-flow test).

## Phase 4 decisions (2026-11-22)

1. **Publishing is explicit.** "Create view link" on the Share screen sends the bill; nothing is uploaded until the owner taps it. The screen says what is sent (names, items, amounts) and that payment details never are.
2. **The snapshot is checked, not trusted.** The server copies only known fields, caps sizes (50 people, 300 items, 20 charges or discounts, 100 characters per text, 100 000 characters per request), and runs the calc engine on it before storing.
3. **Owner token** goes in an `Authorization: Bearer` header and is stored on the device inside the saved bill. A duplicated bill never inherits it. Wrong or missing token: 403 / 401; slug unknown or expired: 404.
4. **Rate limits:** 10 publishes and 60 updates or unpublishes per caller per hour (`@upstash/ratelimit` with Upstash, in memory without). The caller is the first address in `X-Forwarded-For`.
5. **No store, no silent loss:** without Upstash credentials, development and browser tests use an in-memory store. A production build without credentials answers 503 and the app says sharing isn't set up (`ALLOW_MEMORY_STORE=1` is for tests only).
6. **"Update" and "Extend" are the same call.** Both replace the snapshot and restart the 90-day timer. The app compares a hash of the current bill with the one last sent to show "You changed the bill since the link was updated".
7. **Deleting a bill on the phone does not unpublish it.** The link stays until it expires or the owner unpublishes it first. Worth a confirmation hint in Phase 5.
8. **Link base:** links use the address the app is open on (`window.location.origin`), so they are right on any deploy or tunnel. `NEXT_PUBLIC_SITE_URL` only sets the base for link-preview tags.
