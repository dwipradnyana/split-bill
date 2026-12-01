# Payment info, paid status, sharper image, assign on add: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the shared image sharper, let the owner assign people while adding an item, show where to pay (with a Copy button) on the view page, and let the owner mark settlement transfers as paid.

**Architecture:** Pure logic goes in `src/lib/` with colocated Vitest tests: the pixel-ratio helper, `addItem` with assignment, payment-method validation, and paid-mark pruning. UI goes in the existing screens. Payment details live on the `Friend` and on `StoredBill.payTo`, and only receivers' details go into the published `Snapshot`. Paid marks live in `StoredBill.paid` and in the snapshot. They are sent through the existing owner-token `updateOnServer`.

**Tech Stack:** Next.js 16.4 (read `node_modules/next/dist/docs/` before touching routes), React 19, TypeScript, Tailwind 4, Vitest, Playwright, IndexedDB, Upstash Redis.

**Specs:**

- `docs/superpowers/specs/2026-12-01-sharper-image-and-assign-on-add-design.md`
- `docs/superpowers/specs/2026-12-01-payment-info-and-paid-status-design.md`

**Branch:** `feat/payment-info-and-polish`, from `origin/main`. PR #9 is already merged, so `main` has everything.

## Global Constraints

- Money is always integer minor units. No floats for amounts (FR-39).
- All UI text goes in `src/i18n/en.ts` (NFR-13).
- Tap targets are at least 44 px. The main action stays in `StickyActionBar`.
- Split math stays in `src/lib/calc/` and is pure. Bill helpers stay in `src/lib/bill/` and are pure, no React.
- Payment details never appear on the share image (`BillCard`) or in the share text.
- A published snapshot carries `payTo` only for people who are a `to` in the current settlement.
- At most 3 payment methods per person. `provider` ≤ 30 characters, `number` ≤ 34 characters matching `/^[0-9+\- ]+$/` with at least one digit, `holder` ≤ 100 characters (`LIMITS.text`).
- Image pixel ratio = `min(2, sqrt(16_000_000 / (width × height)))`.
- Before each commit, run `npm run check`. It must pass.

## Review Focus

1. **An old published bill (no `payTo` or `paid`) is opened on the view page.** It must render as before. → Task 5 test `parseSnapshot accepts a snapshot without payTo and paid`.
2. **A paid transfer whose amount changes after an edit.** The mark must disappear, and the row must show unpaid. → Task 4 test `prunePaid drops a mark when the amount changes`.
3. **A huge bill (50 people) on iPhone.** The image must not come out blank. → Task 1 test `caps the ratio so the canvas stays under 16M pixels`.
4. **A number typed with spaces or dashes ("1234 5678-90").** Copy must give `1234567890`. → Task 7 test `copyText strips spaces and dashes`.
5. **A paid toggle while offline on a published bill.** The local mark must stay, a notice must show, and PublishPanel must show the link as changed. → Task 6 e2e step `paid toggle offline keeps the mark and shows the notice`.

---

### Task 1: Sharper share image

**Files:**

- Create: `src/lib/share/pixelRatio.ts`, `src/lib/share/pixelRatio.test.ts`
- Modify: `src/components/share/ShareScreen.tsx:56`
- Modify: `docs/REQUIREMENTS.md` FR-21 (add: "rendered at up to 2× for sharpness")

**Interfaces:**

- Produces: `sharePixelRatio(width: number, height: number): number` and `MAX_IMAGE_PIXELS = 16_000_000`.

- [ ] **Step 1: Write failing tests** in `pixelRatio.test.ts`:
  - `returns 2 for a normal card`: `sharePixelRatio(1080, 2400)` → `2`.
  - `caps the ratio so the canvas stays under 16M pixels`: for `(1080, 12000)`, `r = sharePixelRatio(...)`, expect `r < 2`, and `1080*r * 12000*r <= 16_000_000`.
  - `never goes below 1`: `sharePixelRatio(1080, 40000)` → `1`. At that size the old 1× behavior stays.
- [ ] **Step 2:** Run `npx vitest run src/lib/share/pixelRatio.test.ts`. Expect FAIL (module missing).
- [ ] **Step 3: Implement** `sharePixelRatio` as `clamp(sqrt(MAX/(w*h)), 1, 2)`. In `ShareScreen.tsx`, use `pixelRatio: sharePixelRatio(CARD_WIDTH, node.offsetHeight)`.
- [ ] **Step 4:** Run the tests. Expect PASS. Then run `npm run check`.
- [ ] **Step 5: Commit** `feat(share): render the image at up to 2x for sharper text`.

### Task 2: Assign people when adding or editing an item

**Files:**

- Modify: `src/lib/bill/items.ts` (`addItem`, `updateItem`), its tests in `src/lib/bill/bill.test.ts`
- Modify: `src/components/bill/ItemsScreen.tsx` (`ItemSheet`, its `onSave`, and the callers at ~127–133)
- Modify: `src/i18n/en.ts` (`items.forWho`: "Who had it?")
- Test: `e2e/flow.spec.ts`

**Interfaces:**

- Produces: `addItem(bill, item: Omit<Item, "assignedTo"> & { assignedTo?: string[] })`. `updateItem(bill, itemId, fields: Pick<Item, "name" | "unitPrice" | "quantity"> & { assignedTo?: string[] })`. Unknown person ids are dropped, and duplicates are removed.

- [ ] **Step 1: Failing unit tests:**
  - `addItem keeps the given assignedTo`: assign `["a","b"]` → the item's `assignedTo` equals `["a","b"]`.
  - `addItem defaults to unassigned`: no `assignedTo` → `[]`.
  - `addItem drops unknown ids`: `["a","zz"]` → `["a"]`.
  - `updateItem replaces assignedTo when given and keeps it when not`.
- [ ] **Step 2:** Run `npx vitest run src/lib/bill`. Expect FAIL.
- [ ] **Step 3: Implement** the helpers. In `ItemSheet`, add `people: Person[]` and pass the assignment through `onSave(fields & { assignedTo: string[] })`. Show chips under price/qty using the same `chip()` styles, `Critter` and "Everyone" toggle as `ItemCard`. Set `h-11` for a 44 px tap target. Add the `items.forWho` label. Initial state is `item?.assignedTo ?? []`. Hide the row when there are no people.
- [ ] **Step 4: e2e** in `flow.spec.ts`, `assigns people while adding an item`: add an item, tap one person chip in the sheet, save. The item card shows that person's chip pressed (`aria-pressed=true`), and the "unassigned" note is gone.
- [ ] **Step 5:** Run `npm run check` and `npx playwright test e2e/flow.spec.ts`. Expect PASS.
- [ ] **Step 6: Commit** `feat(items): pick who had an item in the add/edit sheet`.

### Task 3: Payment method model and friend/bill storage

**Files:**

- Create: `src/lib/bill/payment.ts`, `src/lib/bill/payment.test.ts`. Export it from `src/lib/bill/index.ts`.
- Modify: `src/lib/bill/friends.ts` (`Friend.payTo?`), `src/lib/bill/model.ts` (`StoredBill.payTo?`, `StoredBill.paid?`)

**Interfaces:**

- Produces:
  - `interface PaymentMethod { provider: string; number: string; holder?: string }`
  - `MAX_METHODS = 3`
  - `parseMethod(input: unknown): PaymentMethod | null`. Trims, checks the Global Constraints limits, and drops an empty `holder`.
  - `cleanMethods(list: readonly unknown[]): PaymentMethod[]`. Valid ones only, first 3.
  - `setPersonPayTo(bill: StoredBill, personId: string, methods: PaymentMethod[]): StoredBill`. An empty list deletes the key.
  - `Friend.payTo?: PaymentMethod[]`, and `StoredBill.payTo?: Record<string, PaymentMethod[]>` keyed by person id.
  - `StoredBill.paid?: PaidMark[]`, where `PaidMark = { from: string; to: string; amount: number }` (exported from `payment.ts`).

- [ ] **Step 1: Failing tests:**
  - `parseMethod accepts {provider:"BCA", number:"1234 5678-90", holder:"Ayu P"}`.
  - It rejects an empty provider, a number with letters, a 35-character number, and a 101-character holder.
  - `cleanMethods keeps at most 3`.
  - `setPersonPayTo with [] removes the person's key`.
  - `removePerson also drops that person's payTo and paid marks`. Find `removePerson` in `model.ts` (~line 176) and extend it.
- [ ] **Step 2:** Run `npx vitest run src/lib/bill`. Expect FAIL.
- [ ] **Step 3: Implement.** No `DB_VERSION` bump, because the new fields are optional.
- [ ] **Step 4:** Tests PASS, and `npm run check` passes.
- [ ] **Step 5: Commit** `feat(bill): payment methods on friends and bills`.

### Task 4: Paid marks follow the settlement

**Files:**

- Create: `src/lib/bill/paid.ts`, `src/lib/bill/paid.test.ts`
- Modify: `src/components/bill/BillProvider.tsx:68-71` (apply `prunePaid` inside `update`)

**Interfaces:**

- Consumes: `PaidMark` (Task 3) and `computeBill(bill).settlement: Transfer[]`.
- Produces:
  - `isPaid(paid: readonly PaidMark[] | undefined, t: Transfer): boolean`. Exact match on from, to and amount.
  - `togglePaid(bill: StoredBill, t: Transfer): StoredBill`.
  - `prunePaid(bill: StoredBill): StoredBill`. Keeps only marks that match a current transfer. Returns the same object when nothing changes. If there are no marks left, it deletes `paid`.
  - `paidCount(paid, settlement): number`.

- [ ] **Step 1: Failing tests** (build bills like `publish.test.ts`'s `bill()`):
  - `togglePaid marks then unmarks a transfer`.
  - `prunePaid keeps a mark that still matches`.
  - `prunePaid drops a mark when the amount changes` (change an item price, then prune → `paid` is undefined).
  - `prunePaid drops all marks when the settlement is held` (the payer mismatch leaves an empty settlement).
  - `paidCount counts only matching marks`.
  - `duplicateBill does not copy paid marks` (but it keeps `payTo`). Extend `duplicateBill` in `model.ts:76`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement.** In `BillProvider.update`, use `const next = prunePaid({ ...change(prev), updatedAt: Date.now() })`.
- [ ] **Step 4:** PASS, and `npm run check` passes.
- [ ] **Step 5: Commit** `feat(bill): paid marks per transfer, dropped when amounts change`.

### Task 5: Snapshot carries receivers' payment details and paid marks

**Files:**

- Modify: `src/lib/publish/types.ts` (`Snapshot` gets optional `payTo` and `paid`; update the FR-23 comment), `src/lib/publish/snapshot.ts` (`toSnapshot`, `parseSnapshot`), `src/lib/publish/publish.test.ts`

**Interfaces:**

- Consumes: `cleanMethods`, `PaidMark` (Task 3), `prunePaid` / `isPaid` (Task 4).
- Produces: `Snapshot.payTo?: { personId: string; methods: PaymentMethod[] }[]` and `Snapshot.paid?: PaidMark[]`. Both are left out of the object when empty, so the `contentHash` of old bills stays the same.

- [ ] **Step 1: Failing tests** in `publish.test.ts`:
  - `toSnapshot includes payTo only for receivers`: Ayu paid. Ayu and Budi both have methods. The snapshot `payTo` has Ayu only.
  - `toSnapshot leaves payTo and paid out when there are none`: `"payTo" in s` is false, and `"paid" in s` is false.
  - `toSnapshot keeps only paid marks that match the settlement`.
  - `parseSnapshot accepts a snapshot without payTo and paid`.
  - `parseSnapshot rejects payTo for an unknown person, more than 3 methods, or a bad number`.
  - `parseSnapshot rejects paid with a non-integer amount or unknown person ids`.
  - `parseSnapshot drops extra fields inside a method`.
- [ ] **Step 2:** Run `npx vitest run src/lib/publish`. Expect FAIL.
- [ ] **Step 3: Implement.** In `toSnapshot`, compute the settlement with the same `calculateBill` call it already makes, but with the real payers. In `parseSnapshot`, cap `payTo` at `LIMITS.people` and `paid` at `LIMITS.payers`.
- [ ] **Step 4:** PASS, and `npm run check` passes.
- [ ] **Step 5: Commit** `feat(publish): send receivers' payment details and paid marks`.

### Task 6: Owner UI for payment details and paid toggles

**Files:**

- Create: `src/components/bill/PaymentMethodsEditor.tsx` (a list of up to 3 rows: provider, number, holder; add/remove; used by both screens below)
- Modify: `src/components/bill/ExtrasScreen.tsx` (`PaidSection`: under the payer chips in single mode, and per payer row in split mode)
- Modify: `src/components/friends/FriendsScreen.tsx` (`EditFriendSheet` gets the editor)
- Modify: `src/components/bill/SetupScreen.tsx` (`add` copies `friend.payTo` into `bill.payTo[newPersonId]`)
- Modify: `src/components/bill/PersonCard.tsx` (`SettleSection` gets optional `paid` and `onTogglePaid`)
- Modify: `src/components/bill/SummaryScreen.tsx`
- Modify: `src/i18n/en.ts`: `pay.details` "Payment details", `pay.provider` "Bank or e-wallet", `pay.number` "Account / phone number", `pay.holder` "Account name (optional)", `pay.add` "Add another", `pay.remove` "Remove", `pay.invalid` "Check the number: digits only", `summary.markPaid` "Paid", `summary.paidCount` "{paid} of {total} paid", `summary.paidNotSent` "Saved here, but the link wasn't updated. Update it from Share."
- Test: `e2e/publish.spec.ts`

**Interfaces:**

- Consumes: Tasks 3–5, `updateOnServer(info, snapshot)` from `src/lib/publish/client.ts`, and `saveFriend` from `src/lib/storage/pending.ts`.
- Produces: `SettleSection` props `paid?: readonly PaidMark[]` and `onTogglePaid?: (t: Transfer) => void`. Without `onTogglePaid`, it is read-only and only shows badges. That mode is used by the view page in Task 7.

- [ ] **Step 1: Editor.** `PaymentMethodsEditor({ value, onChange })`. It validates each row with `parseMethod` on blur, shows `pay.invalid`, and calls `onChange(cleanMethods(rows))`. The number input uses `inputMode="numeric"`.
- [ ] **Step 2: Extras.** For each payer, render the editor bound to `bill.payTo?.[id]`. On change, call `update(b => setPersonPayTo(b, id, methods))`, then find the friend by `nameKey` and `saveFriend({ ...friend, payTo: methods })`.
- [ ] **Step 3: Friends + Setup.** The friend sheet edits `payTo`. When a person is added from a friend with `payTo`, the details are copied into the bill.
- [ ] **Step 4: Summary.** Pass `paid={bill.paid}` and `onTogglePaid`. Each row gets a 44 px toggle (`aria-pressed`), a "Paid" badge with a dimmed row when on, and the `summary.paidCount` count in the header when there is a settlement. On toggle: `update(b => togglePaid(b, t))`. If `bill.published` is set, call `updateOnServer(bill.published, toSnapshot(next))`. On ok, `update(b => ({ ...b, published: r.value }))`. On error, show `summary.paidNotSent` in a `role="status"` line.
- [ ] **Step 5: e2e** in `publish.spec.ts`:
  - `owner adds payment details and marks a transfer paid`: build a bill, add BCA details for the payer in step 3, publish, then toggle the first transfer in Summary. Open the view link: the row shows "Paid", and the count shows "1 of N paid".
  - `paid toggle offline keeps the mark and shows the notice`: same setup, `context.setOffline(true)`, toggle. Expect the notice to be visible, the toggle to stay pressed, and the Share screen's publish panel to show the "changed" state.
- [ ] **Step 6:** Run `npm run check` and `npx playwright test e2e/publish.spec.ts`. Expect PASS.
- [ ] **Step 7: Commit** `feat(pay): enter payment details and mark transfers paid`.

### Task 7: View page shows where to pay, with Copy

**Files:**

- Create: `src/lib/share/copy.ts` + `copy.test.ts`, `src/components/view/PayToSection.tsx`, `src/components/view/CopyButton.tsx`
- Modify: `src/components/view/BillView.tsx`, `src/i18n/en.ts` (`view.payTo` "Pay {name}", `view.copy` "Copy", `view.copied` "Copied", `view.copyAmount` "Copy amount", `view.paidBadge` "Paid")
- Modify: `docs/REQUIREMENTS.md`: revise FR-23 as in the spec; add FR-52 to FR-56 (saved payment details; per-bill details; paid marks per transfer; marks dropped on amount change; view page details with Copy). Update the "Decisions" table if it mentions FR-23.
- Test: `e2e/publish.spec.ts`, `e2e/a11y.spec.ts`

**Interfaces:**

- Consumes: `Snapshot.payTo`/`paid` (Task 5) and `SettleSection` read-only mode (Task 6).
- Produces: `copyText(number: string): string` (removes spaces and dashes, keeps a leading `+`), and `amountText(amount: Minor, currency: string): string` (plain digits for bank apps, e.g. IDR 40425 → `"40425"`, USD 1250 → `"12.50"`).

- [ ] **Step 1: Failing tests** in `copy.test.ts`:
  - `copyText strips spaces and dashes`: `"1234 5678-90"` → `"1234567890"`, and `"+62 812-3456"` → `"+628123456"`.
  - `amountText gives plain digits`: `(40425, "IDR")` → `"40425"`, and `(1250, "USD")` → `"12.50"`.
- [ ] **Step 2:** Run. Expect FAIL. **Step 3:** Implement. Use `minorDigits` from `src/lib/money`.
- [ ] **Step 4: UI.** `CopyButton({ text, label })`: 44 px. It uses `navigator.clipboard.writeText`. On success it shows `view.copied` for 2 s (`aria-live="polite"`). On failure, or with no clipboard, it selects the text next to it so it can be copied by hand. In `BillView`:
  - Pass `paid={snapshot.paid}` to `SettleSection`. Unpaid rows get a `CopyButton` for `amountText`, but not when the settlement is held.
  - Render `PayToSection` under the settlement, one card per `snapshot.payTo` entry with that person's animal: `view.payTo`, then per method the provider, the number and a `CopyButton(copyText(number))`, plus "a.n. {holder}" when set.
- [ ] **Step 5: e2e:** `view page shows payment details and copies the number`. Grant `clipboard-read`/`clipboard-write` in Chromium, click Copy, read the clipboard (expect `1234567890`), and expect "Copied". Then confirm that the Share screen image card (`BillCard`) has no text "1234". Add the view page with payment details to the a11y scan.
- [ ] **Step 6:** Run `npm run check` and `npx playwright test`. All PASS.
- [ ] **Step 7: Commit** `feat(view): show where to pay with copy buttons; revise FR-23`.

### Task 8: Finish

- [ ] Run `npm run build`. Expect success.
- [ ] Update `docs/DEVELOPMENT_PHASES.md` with a short "v1.2: payment details, paid status, sharper image, assign on add" entry.
- [ ] Commit the specs and the plan (`docs/superpowers/`) if they are not committed yet.
- [ ] Hand off to superpowers:finishing-a-development-branch. Do not push without the owner's go-ahead.
