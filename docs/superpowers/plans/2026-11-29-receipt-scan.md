# Receipt Scan (Phase 6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner photographs a receipt on the Start screen, Gemini reads it, the owner checks the result in a review sheet, and "Looks right, continue" creates a pre-filled bill and opens Setup.

**Architecture:** All scan logic sits in `src/lib/scan/` and none of it imports React or Next. The provider module calls Gemini's REST API with plain `fetch`, so there is no SDK dependency and the provider is easy to swap (NFR-9a). The route handler is thin: it wires `handleScan` (testable with plain `Request`s) to the Gemini provider and the existing rate limiter. The client shrinks the photo on a canvas, posts the raw JPEG bytes, and shows the Scan screen (reading and error states) and then the Review sheet, all inside `/new`.

**Tech Stack:** Next.js 16 route handler, React 19, Tailwind 4, Gemini `generateContent` REST API with `responseMimeType: "application/json"` + `responseSchema`, `@upstash/ratelimit` (existing `getLimiter`), Vitest, Playwright (`page.route` fakes `/api/scan`).

**Spec:** `docs/REQUIREMENTS.md` §5.12 (FR-41–FR-51), NFR-8a, NFR-9a, NFR-12, NFR-12a, NFR-12b, decisions 22–25 and 30. Design: canvas https://claude.ai/artifact/GiVmQyjwHEjE8UX5UwdEyJ, artboards `V3Scan` and `V3Review`.

## Global Constraints

- Money is always integer minor units. Converting the model's numbers uses decimal strings, never float arithmetic on minor units (FR-39).
- All UI text goes in `src/i18n/en.ts`. Error copy comes from FR-51 and the V3Scan board, word for word.
- Scan colour is Lagoon (`SCREEN_COLORS.scan`). Render it with `<Screen color="scan">`.
- Limits: images only, at most 4 MB (`413 too_large`, `415 bad_type`). 10 scans per caller per hour. App-wide daily cap is `SCAN_DAILY_LIMIT` (default 200). Text fields are cut to 100 characters, with at most 300 items and at most 20 discounts (NFR-12, NFR-12a).
- Env: `GEMINI_API_KEY` (required, server only), `GEMINI_MODEL` (default `gemini-flash-lite-latest`), `SCAN_DAILY_LIMIT` (default `200`). A missing key returns `503 scan_unavailable` (NFR-12b, decision 22).
- The photo and the model's text are never stored or logged. Logs carry only an error name or HTTP status (FR-50).
- Scanned items are added **unassigned** (decision 24).
- Tap targets ≥ 44 px; axe clean in light and dark (NFR-14).
- Read `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/02-route-segment-config/maxDuration.md` before writing the route (Next 16 differs from older versions).

## Review Focus

1. **Odd number formats from the model**: IDR prices returned as `50.000` (the model copied a thousands dot) or `50000.0`, and USD as `12.5`. Conversion must give 50000 and 1250, and anything negative, non-finite or not a number must drop the row rather than crash.
2. **The model returns valid JSON with the wrong shape**: for example `items` is not an array, a quantity is 0 or fractional, or the currency is `"Rp"`. The parse step must fall back (last-used currency, quantity 1, today's date) or report `no_items`, never throw.
3. **Gemini quota or outage**: a Gemini 429 maps to `daily_limit` (shown as "Scans are resting for today"); 5xx and timeouts map to `503 scan_error`, never a bare 500.
4. **Huge phone photos**: a 12 MP HEIC or JPEG must be shrunk to ≤1600 px on the long side and under 1.5 MB, keeping its rotation, before upload. A photo the browser can't decode shows "Bill couldn't read that one".
5. **Cancel or a retry during a scan**: a cancelled scan never opens the review sheet later, and "Try again" resends the same prepared photo without opening the picker.

---

### Task 1: Scan draft and reply parsing

**Files:**

- Create: `src/lib/scan/draft.ts`, `src/lib/scan/index.ts`
- Test: `src/lib/scan/draft.test.ts`

**Interfaces:**

- Produces:
  ```ts
  export type Unsure = "name" | "quantity" | "price";
  export interface DraftItem {
    name: string;
    quantity: number;
    unitPrice: Minor;
    unsure?: Unsure;
  }
  export interface DraftExtra {
    amount: Minor;
    basisPoints?: number;
  } // basisPoints when a % was printed
  export interface DraftDiscount {
    label?: string;
    amount: Minor;
  }
  export interface ScanDraft {
    place: string;
    date: string | null;
    currency: string;
    currencyFromReceipt: boolean;
    items: DraftItem[];
    service: DraftExtra | null;
    tax: DraftExtra | null;
    discounts: DraftDiscount[];
    total: Minor | null;
  }
  export function toMinor(value: unknown, currency: string): Minor | null;
  export function parseScanReply(
    raw: unknown,
    fallbackCurrency: string,
  ): ScanDraft | null; // null = no items
  export function parsePercentNumber(value: unknown): number | null; // 10 → 1000 bp, (0,100]
  ```

The raw reply shape (the provider's schema in Task 2 asks for exactly this) is: `{ place?: string, date?: string, currency?: string, items?: [{ name, quantity, unitPrice, unsure? }], service?: { amount, percent? }, tax?: { amount, percent? }, discounts?: [{ label?, amount }], total? }`. Amounts are numbers in major units (or numeric strings).

- [ ] **Step 1: Write the failing tests** in `draft.test.ts`:
  - `toMinor(50000, "IDR") === 50000`, `toMinor("50.000", "IDR") === 50000`, `toMinor(12.5, "USD") === 1250`, `toMinor("12.50", "USD") === 1250`, `toMinor(1.2345, "KWD") === 1235` (round half up at the currency's digits), `toMinor(-1, "USD") === null`, `toMinor(NaN, "USD") === null`, `toMinor("abc", "USD") === null`.
  - Worked example (§8): a raw reply with the four items (`Es Teh` quantity 4, unitPrice 5000, `unsure: "quantity"`), service `{amount: 7000, percent: 5}`, tax `{amount: 14700, percent: 10}` and total 161700 parses to a draft with `currency "IDR"`, `currencyFromReceipt true`, `service {amount 7000, basisPoints 500}` and `tax.basisPoints 1000`.
  - Fallbacks: `currency: "Rp"` gives `currency` = fallback and `currencyFromReceipt false`. `date: "20/11/2026"` gives `null` (only real `YYYY-MM-DD` dates are kept). Quantity `0`, `2.5` or missing gives `1`. Names longer than 100 characters are cut to 100. Rows with an empty name or a bad price are dropped. More than 300 items keeps the first 300. Discounts are capped at 20, and an `unsure` value outside the three kinds is dropped.
  - `parseScanReply({ items: [] }, "IDR") === null`, `parseScanReply("x", "IDR") === null`, `parseScanReply({ items: "nope" }, "IDR") === null`.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan/draft.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `draft.ts`. `toMinor` turns a number into a string with `toFixed(digits + 2)`. A string is first passed to the existing `parseAmount(s, currency)`, and if that fails it is read as a plain decimal. Then round half up to `minorDigits(currency)` using string or BigInt arithmetic, and reject anything above `Number.MAX_SAFE_INTEGER`. Check currencies with the existing currency-code check in `src/lib/money` (`isCurrencyCode` or its equivalent; read `currencies.ts` for the exact name). Trim names with `normalizeName`. Re-export from `index.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(scan): parse the model's receipt reply into a draft`.

### Task 2: Gemini provider

**Files:**

- Create: `src/lib/scan/gemini.ts`
- Test: `src/lib/scan/gemini.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export type ProviderError = "quota" | "unreadable" | "down";
  export type ProviderResult =
    { ok: true; reply: unknown } | { ok: false; error: ProviderError };
  export type ReceiptReader = (
    image: { base64: string; mimeType: string },
    signal?: AbortSignal,
  ) => Promise<ProviderResult>;
  export const RECEIPT_SCHEMA: object; // the responseSchema
  export const RECEIPT_PROMPT: string;
  export function createGeminiReader(opts: {
    apiKey: string;
    model: string;
    fetch?: typeof fetch;
    timeoutMs?: number;
  }): ReceiptReader;
  ```

- [ ] **Step 1: Write the failing tests** using a fake `fetch` that records the request:
  - It POSTs to `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`, with header `x-goog-api-key: <key>` (the key never appears in the URL). The body has `contents[0].parts` = `[{ inline_data: { mime_type, data } }, { text: RECEIPT_PROMPT }]` and `generationConfig.responseMimeType === "application/json"`, and `generationConfig.responseSchema` is `RECEIPT_SCHEMA`.
  - A 200 response with `candidates[0].content.parts[0].text` = `'{"items":[]}'` gives `{ ok: true, reply: { items: [] } }`.
  - Text that is not JSON, no candidates, or `finishReason: "SAFETY"` gives `unreadable`.
  - HTTP 429 gives `quota`. HTTP 500 or 503, a fetch rejection, or a timeout (a fake fetch that waits for the abort signal, with `timeoutMs: 10`) gives `down`.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan/gemini.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** The schema uses Gemini's OpenAPI subset (`type: "OBJECT"`, `"ARRAY"`, `"STRING"`, `"NUMBER"`, `"INTEGER"`, plus `enum` for `unsure`) and matches Task 1's raw shape. The prompt says:
  - Read a restaurant or shop receipt.
  - Give amounts in major units exactly as printed, without thousands separators.
  - Skip table number, cashier, payment, cash and change lines.
  - Give `unitPrice` per unit (line total ÷ quantity).
  - Mark `unsure` when a field is hard to read.
  - Give `currency` as an ISO 4217 code only when it can be inferred (for example Rp or PB1 → IDR).
  - Give `date` as YYYY-MM-DD.

  Combine the caller's signal with `AbortSignal.timeout(timeoutMs ?? 25_000)` using `AbortSignal.any`. Catch every error without logging the body.

- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(scan): Gemini receipt reader behind one module`.

### Task 3: `POST /api/scan`

**Files:**

- Create: `src/lib/scan/api.ts`, `src/app/api/scan/route.ts`
- Modify: `.env.example` (add the three env vars with comments)
- Test: `src/lib/scan/api.test.ts`

**Interfaces:**

- Consumes: `ReceiptReader` (Task 2), `parseScanReply` (Task 1), `Limiter`, `callerId` and `getLimiter` from `src/lib/publish/ratelimit.ts`.
- Produces:

  ```ts
  export const SCAN_MAX_BYTES = 4 * 1024 * 1024;
  export const SCAN_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ];
  export function handleScan(
    request: Request,
    deps: {
      reader: ReceiptReader | null;
      perCaller: Limiter;
      daily: Limiter;
    },
  ): Promise<Response>;
  // 200 { draft: ScanDraft } | 4xx/5xx { error: ScanErrorCode }
  export type ScanErrorCode =
    | "too_large"
    | "bad_type"
    | "rate_limited"
    | "daily_limit"
    | "unreadable"
    | "no_items"
    | "scan_unavailable"
    | "scan_error";
  ```

  The request body is the raw image bytes, `Content-Type` is the image type, and the optional header `X-Fallback-Currency` is checked as an ISO code (default `IDR`).

- [ ] **Step 1: Write the failing tests** with a fake reader and memory limiters (`createMemoryLimiter`):
  - A JPEG body with a reader that returns the worked-example reply gives `200` and `draft.items.length === 4`. The reader receives base64 of exactly the body bytes and `mimeType: "image/jpeg"`. The response has `Cache-Control: no-store`.
  - `reader: null` gives `503 scan_unavailable`. `text/plain` gives `415 bad_type`. A body of `SCAN_MAX_BYTES + 1` bytes, or a `Content-Length` above it, gives `413 too_large` and the reader is not called.
  - The per-caller limiter saying no gives `429 rate_limited` with `Retry-After`. The daily limiter saying no gives `429 daily_limit`. The daily limiter is not used up when the request is rejected earlier (bad type or too large).
  - Reader `quota` gives `429 daily_limit`. Reader `unreadable` gives `422 unreadable`. Reader `down` gives `503 scan_error`. A reply with no items gives `422 no_items`. A reader that throws gives `503 scan_error`.
  - Logging: spy on `console.error` and `console.log` across all cases. No call contains the base64 data or any item name.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan/api.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `api.ts`. Read the body with a byte-capped reader, following `readLimitedText` in `src/lib/publish/api.ts` but collecting `Uint8Array` chunks. Order of checks: type, then size, then per-caller limit, then daily limit, then reader. Then the route:
  ```ts
  export const maxDuration = 30; // confirm against the Next 16 doc in Global Constraints
  export async function POST(request: Request) {
    const key = process.env.GEMINI_API_KEY;
    return handleScan(request, {
      reader: key
        ? createGeminiReader({
            apiKey: key,
            model: process.env.GEMINI_MODEL || "gemini-flash-lite-latest",
          })
        : null,
      perCaller: getLimiter("scan", 10, 3600),
      daily: dailyLimiter(), // getLimiter("scan-day", Number(process.env.SCAN_DAILY_LIMIT) || 200, 86400), keyed by the constant "all"
    });
  }
  ```
- [ ] **Step 4: Run** the tests, then `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(scan): POST /api/scan with size, type and rate limits`.

### Task 4: Review rows, receipt check and draft → bill

**Files:**

- Create: `src/lib/scan/review.ts`
- Modify: `src/lib/bill/model.ts` (`StoredBill.fromReceipt?: { items: number }`)
- Test: `src/lib/scan/review.test.ts`

**Interfaces:**

- Consumes: `ScanDraft` (Task 1), `createBill`, `computeBill`, `upsertCharge` and the discount helpers from `src/lib/bill`, and `formatAmount` and `parseAmount`.
- Produces:

  ```ts
  export interface ReviewRow {
    key: string;
    name: string;
    quantity: string;
    price: string;
    unsure?: Unsure;
  }
  export function toRows(draft: ScanDraft, newKey: () => string): ReviewRow[];
  export function rowsToItems(
    rows: ReviewRow[],
    currency: string,
  ): { ok: true; items: DraftItem[] } | { ok: false; badKeys: string[] };
  export function draftCheck(draft: ScanDraft): {
    itemsTotal: Minor;
    total: Minor | null;
    difference: number | null;
  }; // difference = printed − calculated
  export function billFromDraft(
    draft: ScanDraft,
    opts: { id: string; now: number; today: string; newId: () => string },
  ): StoredBill;
  ```

- [ ] **Step 1: Write the failing tests:**
  - `billFromDraft` on the worked-example draft: title is `"Warung X"`, `date` is the draft date (or `today` when the draft date is null), and `currency` is `IDR`. There are 4 items, all with `assignedTo: []`. Service is `{ type: "service", value: percent 500 }` and tax is `percent 1000`. `taxOnSubtotalOnly` is `false`, because 10% of (140 000 + 7 000) = 14 700 matches the printed tax. `receiptTotal` is 161700, `people` is empty, and `fromReceipt` is `{ items: 4 }`. `computeBill(bill).total === 161700`.
  - Tax base choice: tax `{ amount: 14000, basisPoints: 1000 }` with service 7000 gives `taxOnSubtotalOnly: true`.
  - Extras printed without a % become fixed amounts. Discounts become fixed `proportional` discounts carrying their labels.
  - `draftCheck(worked example).difference === 0`. With the Sate row removed it is `40000` (the app total is lower).
  - `rowsToItems`: `"40.000"` IDR becomes 40000. A row with price `"x"` or quantity `"0"` is listed in `badKeys`. An empty row (no name and no price) is skipped rather than treated as bad.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan/review.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `draftCheck` builds the bill with `billFromDraft` and uses `computeBill(bill).total`, so the check is exactly the FR-16 check. Confirm that `parseSnapshot` drops `fromReceipt` (it whitelists fields). Add a line to the existing snapshot test asserting that.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(scan): review rows and scanned draft into a bill`.

### Task 5: Shrink the photo and call the API from the browser

**Files:**

- Create: `src/lib/scan/image.ts`, `src/lib/scan/client.ts`
- Test: `src/lib/scan/image.test.ts`, `src/lib/scan/client.test.ts`

**Interfaces:**

- Produces:
  ```ts
  export function fitSize(
    w: number,
    h: number,
    max?: number,
  ): { width: number; height: number }; // max 1600, never upscales
  export async function prepareImage(file: Blob): Promise<Blob>; // JPEG ≤ 1600 px, quality 0.82, then 0.7 / 0.6 until < 1.5 MB; throws ScanImageError
  export type ScanFailure =
    "unreadable" | "nothing" | "offline" | "limit" | "down";
  export async function scanReceipt(
    photo: Blob,
    fallbackCurrency: string,
    signal?: AbortSignal,
    f?: typeof fetch,
  ): Promise<
    | { ok: true; draft: ScanDraft }
    | { ok: false; error: ScanFailure }
    | { ok: false; error: "cancelled" }
  >;
  ```
- [ ] **Step 1: Write the failing tests:**
  - `fitSize(4000, 3000)` gives `{1600, 1200}`, `fitSize(3000, 4000)` gives `{1200, 1600}`, and `fitSize(800, 600)` stays unchanged.
  - `scanReceipt` with a fake fetch posts to `/api/scan` with `Content-Type` = the blob type and `X-Fallback-Currency`. The status mapping is:
    - 200 → ok
    - 422 `unreadable` → `unreadable`
    - 422 `no_items` → `nothing`
    - 429 `daily_limit` → `limit`
    - 429 `rate_limited` → `limit`
    - 413 or 415 → `unreadable`
    - 503 → `down`
    - fetch `TypeError` → `offline`
    - abort → `cancelled`
    - a 200 whose body is not a valid draft → `down`
- [ ] **Step 2: Run** `npx vitest run src/lib/scan/image.test.ts src/lib/scan/client.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `prepareImage` uses `createImageBitmap(file, { imageOrientation: "from-image" })`, draws onto a canvas at `fitSize`, then calls `canvas.toBlob(..., "image/jpeg", q)`. Redrawing on a canvas drops EXIF data, including location. A decode failure throws `ScanImageError`, which the UI shows as `unreadable`. The canvas part is covered by e2e only, because the unit tests run in a node environment.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(scan): shrink photos in the browser and call the scan API`.

### Task 6: Scan screen, review sheet, and Start screen wiring

**Files:**

- Create: `src/components/scan/ScanScreen.tsx` (reading and error states), `src/components/scan/ReviewSheet.tsx`, `src/components/scan/ScanPrivacySheet.tsx`
- Modify: `src/components/start/StartScreen.tsx`, `src/components/bill/SetupScreen.tsx`, `src/i18n/en.ts`
- Test: `e2e/scan.spec.ts`, `e2e/a11y.spec.ts`

**Interfaces:**

- Consumes: everything from Tasks 1–5, plus `BillToucan`, `Screen`, `Sheet`, `PrimaryAction`, `CurrencySheet` and `getSetting("lastCurrency")`.
- State in `StartScreen`: `{ kind: "idle" } | { kind: "reading"; photo: Blob } | { kind: "failed"; error: ScanFailure; photo?: Blob } | { kind: "review"; draft: ScanDraft }`, plus an `AbortController` in a ref.

Copy, added to `en.ts` as `en.scan.*` from V3Scan and V3Review word for word:

- **Start screen card:**
  - The "COMING SOON" badge becomes `"FASTEST"`.
  - Privacy note under the card body: "Your photo goes to our server and to Google to read it. We don't keep it." It ends with a link-styled button, "How it works", which opens `ScanPrivacySheet`.
  - The sheet text says that Google's free tier may use submitted photos to improve its products, that nothing is stored by Split Bill, and that you can always type it in instead.
- **Scan screen header:** pill "Scan receipt"; close button labelled "Close".
- **Reading state:** "Reading the receipt…" in `role="status"`, "Usually about 10 seconds", and a Cancel button.
- **Error states:** the five FR-51 states, with title, body, Bill pose and retry label exactly as listed in `V3Scan`'s `errs` map. Each shows the pill "Nothing was added to your bill" and a "Type it in instead" button.
- **Review sheet:**
  - Heading "Check what I read", with subline "{n} items + service and tax · fix anything that's off". Make the subline adapt when there is no service or tax.
  - Field label "Restaurant · becomes the bill title". Column labels Item, Qty, Price ({cur}). "+ Add a row".
  - Unsure-row notes: "Not sure about the {name|quantity|price}. Please check."
  - Totals block: Items, Service {p}%, Tax {p}%, Discount, Printed total.
  - Check line using the FR-16 wording: "✓ Matches the receipt", or "{cur} {diff} lower than the receipt" / "{cur} {diff} higher than the receipt".
  - Currency note: "This receipt looks like {receipt}, but your last bills used {last}. Pick the currency on the next screen. Amounts won't be converted."
  - Buttons "Discard" and "Looks right, continue", with "Next: add who was there, then tap who had what." underneath.
- **Setup notice** (shown while `bill.fromReceipt` is set and the bill has no people): "From your receipt: title, {n} items, tax and service are filled in."

- [ ] **Step 1: Write the failing e2e** `e2e/scan.spec.ts`. Use `page.route("**/api/scan", ...)` to answer with fixtures, and use `setInputFiles` on the hidden file input with a small JPEG made in the test (`Buffer` of a 1×1 JPEG under `e2e/fixtures/receipt.jpg`).
  - **Happy path:** Home → Start → choose a photo. The reading status is visible. The review shows 4 rows and the "Not sure about the quantity" note on Es Teh, and "✓ Matches the receipt" is shown. Remove Sate and the check reads "IDR 40.000 lower than the receipt". Discard returns to the Start heading. Scan again, then "Looks right, continue": the URL is `/bill/setup`, the title field shows "Warung X", and the "From your receipt" notice is visible. Add Ayu and Budi. Items shows 4 items needing someone.
  - **Errors:** each fixture `{status, error}` (422 `unreadable`, 422 `no_items`, 503, 429 `daily_limit`, and `route.abort("internetdisconnected")`) shows its title. The daily-limit state has no retry button. "Type it in instead" lands on `/bill/setup`. "Try again" after a 503 posts a second time without a new file choice (count the requests).
  - **Cancel:** the route delays its answer by 2 s. Click Cancel, and Start is shown with no review sheet even after the answer would have arrived.
  - **Currency:** the fixture has currency `USD`, `currencyFromReceipt: true`, and the last-used currency is IDR, so the currency note is visible.
- [ ] **Step 2: Run** `npx playwright test e2e/scan.spec.ts --project=mobile-chrome`. Expected: FAIL.
- [ ] **Step 3: Implement** the components.
  - The scan card becomes a `<label>` wrapping a visually hidden `<input type="file" accept="image/*" capture="environment">`, so keyboard and screen reader users can reach it and the disabled-card Tab issue is fixed.
  - On change: `prepareImage`, then `scanReceipt`. The fallback currency is `lastCurrency`.
  - The Review sheet keeps `ReviewRow[]` plus the place string in local state, and recomputes `draftCheck` from `rowsToItems` on every edit. Rows that fail to parse get the bad border and keep "Looks right, continue" disabled, with the reason as its label: "Fix the highlighted rows to continue".
  - Continue calls `billFromDraft`, then `putBill`, `setSetting("currentBillId")`, `setSetting("lastCurrency", draft.currency)`, then `router.push("/bill/setup")`.
  - Ignore a result that arrives after the controller was aborted.
- [ ] **Step 4: Add** the reading state, one error state and the review sheet to the axe loop in `e2e/a11y.spec.ts` (light and dark) using the same route fakes. Then run `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Run** `npm run check`. Expected: pass. **Commit** `feat(scan): scan from the Start screen with review before use`.

### Task 7: Docs

**Files:**

- Modify: `docs/REQUIREMENTS.md` (FR-41: scan card enabled; decision 31: default model Flash-Lite plus `SCAN_DAILY_LIMIT`; §9 env vars; release plan v1.1 status), `docs/DEVELOPMENT_PHASES.md` (Phase 6 scan done), `README.md` (env setup, if it lists env vars).

- [ ] **Step 1:** Make the edits, then run `npm run format:check`. Expected: pass.
- [ ] **Step 2: Commit** `docs: receipt scan shipped in v1.1`.
