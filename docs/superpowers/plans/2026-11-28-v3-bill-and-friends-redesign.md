# Version 3 "Bill & friends" Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every screen of the live app to design Version 3 "Bill & friends" (toucan mascot, animal avatars per person, a fixed jungle color per screen, Fredoka + Nunito), remove the theme picker, and add the new Start screen with the scan option visible but disabled until Phase 6.

**Architecture:** Design data (animals, palette, mascot poses) lives in small pure modules under `src/lib/` with unit tests. The two shared design components (Bill the toucan, Critter avatar) become React SVG components ported from the canvas. Screens keep their current logic and routes; only markup, tokens and copy change, plus one new route `/new` (Start). A person's animal is new optional data on `Person` and `Friend`, carried into the published snapshot so the view page can show it.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4, Vitest, Playwright + axe. Read `node_modules/next/dist/docs/` before touching routing or `next/font` (AGENTS.md).

**Spec:**

- Design canvas, page "Version 3 · Bill & friends": https://claude.ai/artifact/GiVmQyjwHEjE8UX5UwdEyJ (boards `V3*.dc.html`; a local copy was saved under the session scratchpad `artifact-files/7f444d4f-…/project/`). Re-read a board with the Artifact tool's `read` action and `path: "project/V3<Name>.dc.html"`.
- Requirements: `docs/REQUIREMENTS.md` (v1.1). Task 1 updates it to match V3.

## Global Constraints

- Money is always integer minor units; all split math stays in `src/lib/calc/` with no React imports (FR-39, NFR-9).
- All UI text goes in `src/i18n/en.ts` (NFR-13). Copy below in quotes is exact.
- Mobile-first 360–430 px; tap targets ≥ 44 px; main action in the sticky bar (NFR-1, NFR-2).
- WCAG 2.1 AA: every text/background pair ≥ 4.5:1 (≥ 3:1 for text ≥ 24 px), checked by axe on every screen in light and dark (NFR-14).
- Fonts: Fredoka 500/600/700 for titles and amounts, Nunito 500–800 for everything else, both via `next/font/google` (no runtime Google Fonts link).
- **No theme picker** (user decision 2026-11-28): the Theme screen, `/theme` route, accent store and theme script are removed. Each screen has a fixed color; dark mode follows the system only (`prefers-color-scheme`), with no in-app switch.
- Palette: Leaf `#138A55`, Grape `#6A3DF0`, Mango `#FFB020`, Lagoon `#0A8CA3`, Chili `#E0473B`, Berry `#C2337A`, Cobalt `#2F6FED`, Cocoa `#8A5A3C`.
- Screen colors (from the V3 boards): Home Leaf, Start Grape, Setup Grape, Items Mango, Extras Cobalt, Summary Chili, Share Berry, View page Leaf, Saved friends Cocoa, Scan/Review (Phase 6) Lagoon, error and not-found pages Leaf.
- Fixed colors: ink `#1C1530`, cream card `#FFF6E9`, card sub-text `#5A5170`, card line `#E5DCCB`, field `#FFFFFF`. Dark mode: bg `#17121F`, card `#251E33`, fg `#FFF6E9`, card sub `#BDB4CF`, line `#3A3150`, field `#302842`.
- Light mode: screen background is the screen's color; cards are cream. Dark mode: background `#17121F`; buttons use the screen's color.
- Chunky shadow on cards and main buttons: `0 5px 0 rgba(28,21,48,0.18)` (cards), `0 6px 0 rgba(28,21,48,0.25)` (main button). Radii: cards 24–28 px, buttons pill.
- Icons: inline stroke SVG, never emoji. Bill and critter SVGs: `aria-hidden` when decorative, else `role="img"` + label.
- The bill image (PNG) is always light (NFR-5).
- No payment details anywhere (FR-23).
- Before each commit: `npm run check`. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Work on a branch `feat/v3-design` off `main`.

## Review Focus

1. **Accent backgrounds failing contrast.** Leaf, Lagoon and Chili as raw backgrounds give < 4.5:1 with both white and ink text. Expected: the derived screen background is darkened (or lightened, for Mango) just enough that body text passes; the stored screen color stays the designed hex. Pinned in Task 3.
2. **Old saved data.** A bill or saved friend stored before this change has no `animal`, and an old theme value may still sit in local storage. Expected: bills open with animals auto-assigned and saved, friends get one on next use, the leftover theme key is ignored and removed with no crash; a bookmarked `/theme` shows the not-found page. Pinned in Tasks 2 and 3.
3. **More than 8 people.** Only 8 animals exist; a bill can have 50 people. Expected: animals repeat in order after all 8 are used; nothing breaks. Pinned in Task 2.
4. **Published snapshot with a bad `animal`.** A crafted publish request with `animal: "dragon"` or a number. Expected: the server drops the field (person shows the default for their position), the bill still publishes. Pinned in Task 2.
5. **Disabled scan card reachable by keyboard and screen reader.** Expected: it is a real disabled `<button>` that says it is coming soon, not a link that goes nowhere. Pinned in Task 5.

---

### Task 1: Update the PRD and build plan for V3

**Files:**

- Modify: `docs/REQUIREMENTS.md`
- Modify: `docs/DEVELOPMENT_PHASES.md`

- [ ] **Step 1: Edit `docs/REQUIREMENTS.md`**
  - §3 Person: add "an animal avatar (one of 8: fox, bear, cat, frog, panda, bunny, owl, koala), auto-picked and changeable". Saved friend: keeps its animal.
  - §4 flow: Home → **Start** ("Scan the receipt" or "Type it in") → (scan → reading → review) → Setup → Items → Extras → Summary → Share.
  - New FR-3b: each new person gets the next animal not yet used on the bill (repeating after 8); the owner can change it in the add-person row or the edit-person sheet. Saved friends bring their animal.
  - §5.12 receipt scan: the scan starts from the Start screen (not the Items screen). The review sheet also shows restaurant name (becomes the title), date and currency read from the receipt. "Looks right, continue" creates the bill with those, then goes to Setup with a "From your receipt" note. Scan errors (unreadable, nothing found, offline, daily limit, service down) use the V3 Scan board copy and offer "Type it in instead".
  - §6.1 NFR-5: no theme picker. Each screen has a fixed color (list from Global Constraints); light mode uses it as the background, darkened or lightened where needed to keep AA; dark mode follows the system. The bill image stays light.
  - §7: remove the Theme screen. §10: mark 17 as replaced by 29, add 29 "No theme picker: each screen has its own color; dark mode follows the system".
  - §7 screens: add Start (with the scan card disabled until v1.1) and the mascot "Bill the toucan" and its poses (wave, think, receipt, party, calm, sleep) and where each appears (from the V3 Cast board).
  - §10 decisions: 26 "UI follows design Version 3 (Bill & friends)", replacing 16; 27 "Each person has an animal avatar; it is published with the bill"; 28 "Start screen ships before the scan, with the scan card disabled".
- [ ] **Step 2: Edit `docs/DEVELOPMENT_PHASES.md` Phase 6** so the scan is wired into the existing Start screen and its review sheet fills title, date, currency, items and extras.
- [ ] **Step 3: Format and commit**

Run: `npx prettier --write docs && npm run format:check`
Expected: "All matched files use Prettier code style!"

```bash
git add docs/REQUIREMENTS.md docs/DEVELOPMENT_PHASES.md docs/superpowers
git commit -m "docs: requirements for design Version 3 and the Start screen"
```

---

### Task 2: Animals as data (model, friends, snapshot)

**Files:**

- Create: `src/lib/bill/animals.ts`, `src/lib/bill/animals.test.ts`
- Modify: `src/lib/calc/types.ts` (Person), `src/lib/bill/model.ts` (addPerson, new setPersonAnimal, ensureAnimals), `src/lib/bill/friends.ts` (Friend, recordFriend), `src/lib/bill/index.ts`, `src/lib/publish/snapshot.ts`, `src/components/bill/BillProvider.tsx` (run `ensureAnimals` on load)
- Test: `src/lib/bill/animals.test.ts`, `src/lib/bill/bill.test.ts`, `src/lib/publish/publish.test.ts`

**Interfaces:**

- Produces:
  - `export const ANIMALS: readonly { kind: AnimalKind; name: string; tint: string; card: string }[]`, in order fox, bear, cat, frog, panda, bunny, owl, koala.
  - `export type AnimalKind = "fox" | "bear" | "cat" | "frog" | "panda" | "bunny" | "owl" | "koala"`
  - `export function isAnimal(v: unknown): v is AnimalKind`
  - `export function nextAnimal(used: readonly (AnimalKind | undefined)[]): AnimalKind`
  - `export function animalStyle(kind: AnimalKind): { tint: string; card: string }`
  - `Person.animal?: AnimalKind` (calc ignores it)
  - `addPerson(bill, rawName, id, animal?: AnimalKind): NameResult` (omitted → `nextAnimal`)
  - `setPersonAnimal(bill, personId, animal): StoredBill`
  - `ensureAnimals(bill): StoredBill` (returns the same object when nothing changed)
  - `Friend.animal?: AnimalKind`; `recordFriend(friends, rawName, now, newId, animal?)` keeps an existing friend's animal unless one is passed.

Tints and card colors (tint from the design; card colors for fox/bear/cat/frog from the design, the other four chosen to match):

| kind  | tint      | card      |
| ----- | --------- | --------- |
| fox   | `#FFE2CC` | `#FFB020` |
| bear  | `#F3E1CF` | `#6ED3E8` |
| cat   | `#E8E1FF` | `#FF9ACB` |
| frog  | `#D9F5DF` | `#A7E05A` |
| panda | `#EDEBF0` | `#D7D2E3` |
| bunny | `#FFE3F0` | `#FFC2DD` |
| owl   | `#DDE8FA` | `#9CC2FF` |
| koala | `#E6E8EE` | `#C9CED9` |

- [ ] **Step 1: Write failing tests** in `animals.test.ts`:

```ts
it("picks the first unused animal", () => {
  expect(nextAnimal([])).toBe("fox");
  expect(nextAnimal(["fox", "cat"])).toBe("bear");
});
it("repeats in order after all 8 are used", () => {
  const all = ANIMALS.map((a) => a.kind);
  expect(nextAnimal(all)).toBe("fox");
  expect(nextAnimal([...all, "fox"])).toBe("bear");
});
it("ink #1C1530 reads on every card color", () => {
  for (const a of ANIMALS)
    expect(contrast("#1C1530", a.card)).toBeGreaterThanOrEqual(4.5);
});
```

In `bill.test.ts`: `addPerson` without an animal gives fox then bear; `addPerson(..., "owl")` keeps owl; `ensureAnimals` on a bill whose people have no animal assigns fox, bear, cat in order and leaves a bill that already has animals `toBe` the same object.

In `publish.test.ts`: a publish payload with `animal: "cat"` round-trips into the stored snapshot; `animal: "dragon"` and `animal: 3` are dropped (person has no `animal`) and the publish still succeeds.

- [ ] **Step 2: Run** `npx vitest run src/lib/bill src/lib/publish` — Expected: FAIL (module/exports missing).
- [ ] **Step 3: Implement** the interfaces above. In `snapshot.ts` copy `animal` only when `isAnimal(p.animal)`. `nextAnimal`: count uses per kind, return the first kind with the lowest count. `BillProvider` saves the bill once after `ensureAnimals` changes it.
- [ ] **Step 4: Run** `npx vitest run` — Expected: all pass.
- [ ] **Step 5: Commit** `feat: animal avatars as bill, friend and snapshot data`

---

### Task 3: Screen colors, V3 tokens and fonts; remove the theme picker

**Files:**

- Modify: `src/lib/theme.ts`, `src/lib/theme.test.ts`, `src/app/globals.css`, `src/app/layout.tsx` (fonts; drop the theme script)
- Create: `src/components/ui/Screen.tsx`
- Delete: `src/app/theme/page.tsx`, `src/components/theme/` (ThemeScreen, themeScript, themeStore), the `theme` strings in `src/i18n/en.ts`, the Theme link on Home, and Theme entries in e2e/a11y specs

**Interfaces:**

- Produces:
  - `SCREEN_COLORS = { home: "#138A55", start: "#6A3DF0", setup: "#6A3DF0", items: "#FFB020", extras: "#2F6FED", summary: "#E0473B", share: "#C2337A", view: "#138A55", friends: "#8A5A3C", scan: "#0A8CA3", fallback: "#138A55" } as const`; `type ScreenKey = keyof typeof SCREEN_COLORS`.
  - `Screen({ color, children, className? }: { color: ScreenKey; children: ReactNode; className?: string })`: full-height wrapper that sets the light CSS variables for its color inline and the dark ones via a class under `@media (prefers-color-scheme: dark)`, so the right colors show on first paint with no script. Every screen in Tasks 5–12 wraps its content in `Screen`.
  - `themeColors(color: string, dark: boolean): ThemeColors` where `ThemeColors` = `{ bg, fg, sub, glass, card, cardFg, cardSub, line, field, btnBg, btnFg, accent, onAccent, warnBg, warnFg, okBg, okFg, badBg, badFg }`.
  - CSS variables with the same names in kebab case (`--bg`, `--fg`, `--sub`, `--glass`, `--card`, `--card-fg`, `--card-sub`, `--line`, `--field`, `--btn-bg`, `--btn-fg`, `--accent`, `--on-accent`, `--warn-bg`, `--warn-fg`, `--ok-bg`, `--ok-fg`, `--bad-bg`, `--bad-fg`) exposed to Tailwind as `bg-bg`, `text-card-fg`, etc. via `@theme inline`; `--font-display` = Fredoka, `--font-sans` = Nunito.
- Light values: `bg` = the screen color adjusted so `fg` passes; `fg` = ink `#1C1530` when the color's luminance > 0.25, else `#FFFFFF`; `sub` = `fg` mixed toward `bg` but kept ≥ 4.5:1; `glass` = `rgba(28,21,48,0.10)` on light colors, `rgba(255,255,255,0.18)` on dark ones; `btnBg`/`btnFg` = ink/white on light colors, white/ink on dark ones; cards cream per Global Constraints. Dark values per Global Constraints, `btnBg` = the screen color, `btnFg` = `onAccent`. Status pairs from the V3 Review board: light warn `#FFF1D6`/`#7A4A00`, ok `#D9F5DF`/`#0B5A33`, bad `#FFE1DD`/`#9A1F14`; dark warn `rgba(255,176,32,0.14)`/`#FFC965`, ok `rgba(76,196,107,0.16)`/`#8BE3A2`, bad `rgba(255,90,78,0.16)`/`#FF9A8F`.

- [ ] **Step 1: Write failing tests** in `theme.test.ts`, replacing the Bento cases:

```ts
const colors = [...new Set(Object.values(SCREEN_COLORS))];
it.each(colors)("light %s: text and sub text pass AA on the screen", (hex) => {
  const c = themeColors(hex, false);
  expect(contrast(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.sub, c.bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.btnFg, c.btnBg)).toBeGreaterThanOrEqual(4.5);
});
it.each(colors)("dark %s: button text passes AA", (hex) => {
  const c = themeColors(hex, true);
  expect(contrast(c.btnFg, c.btnBg)).toBeGreaterThanOrEqual(4.5);
});
it("keeps the designed background when it already passes", () => {
  expect(themeColors("#6A3DF0", false).bg).toBe("#6A3DF0"); // Grape already passes with white
});
```

Also: card pairs (`cardFg`/`card`, `cardSub`/`card`, `warnFg`/`warnBg`, `okFg`/`okBg`, `badFg`/`badBg`) pass 4.5 in both modes (`warnBg` etc. composited over `card` for the rgba dark values).

- [ ] **Step 2: Run** `npx vitest run src/lib/theme.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Adjust `bg` by mixing the color toward black (white text) or white (ink text) in 0.02 steps until `contrast(fg, bg) ≥ 4.5`. Update `globals.css` defaults to Leaf light, with the dark ground under `@media (prefers-color-scheme: dark)` and `color-scheme: light dark`. Remove the theme script and store; on app start delete the old theme key from local storage inside try/catch. Load Fredoka and Nunito in `layout.tsx` with `next/font/google` (`display: "swap"`, `subsets: ["latin"]`), remove Inter/Bricolage.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck` — Expected: pass (screens may look wrong until later tasks; class names that no longer exist are fixed in Tasks 5–12, so grep and replace removed tokens `bg-card2`, `text-muted`, `bg-soft`, `text-ink` with their new equivalents here so the build stays green).
- [ ] **Step 5: Commit** `feat: V3 screen colors and fonts; remove the theme picker`

---

### Task 4: Bill the toucan and Critter components

**Files:**

- Create: `src/components/mascot/BillToucan.tsx`, `src/components/mascot/Critter.tsx`, `src/components/mascot/CritterStack.tsx`
- Delete: `src/components/ui/Avatar.tsx` (replace its imports with `Critter`)
- Test: `src/components/mascot/mascot.test.tsx` (Vitest + React DOM render; if the project has no component-test setup, add `@testing-library/react` as a dev dependency)

**Interfaces:**

- Produces:
  - `BillToucan({ pose, size, label? }: { pose: "wave" | "think" | "receipt" | "party" | "calm" | "sleep"; size: number; label?: string })`. With `label` → `role="img"` + `aria-label`; without → `aria-hidden="true"`.
  - `Critter({ kind, size, bg?, label? }: { kind: AnimalKind; size: number; bg?: string; label?: string })`, round, `bg` defaults to `animalStyle(kind).tint`; same labelling rule.
  - `CritterStack({ kinds, max = 3, size = 32 })`: overlapping critters (−12 px), then a "+N" ink bubble for the rest (Home recent bills).
- SVG paths: copy verbatim from `V3Bill.dc.html` and `V3Critter.dc.html` (pose rules in `V3Bill`'s `renderVals`: wing position per pose, eyes open/happy/asleep, confetti for party, "z z" for sleep, receipt for receipt). Convert attributes to JSX (`stroke-width` → `strokeWidth`, `display` via conditional rendering).

- [ ] **Step 1: Write failing tests:** `BillToucan` with `pose="party"` renders the confetti group and the happy eyes, and no open eyes; `pose="sleep"` renders the "z" text; with `label="Bill the toucan waving"` it has `role="img"` and that name; `Critter kind="owl"` renders with `bg` `#DDE8FA` by default; `CritterStack` with 5 kinds and `max=3` shows 3 critters and "+2".
- [ ] **Step 2: Run** `npx vitest run src/components/mascot` — Expected: FAIL.
- [ ] **Step 3: Implement** the three components.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck` — Expected: pass.
- [ ] **Step 5: Commit** `feat: Bill the toucan and critter avatars`

---

### Task 5: Home and the new Start screen

**Files:**

- Modify: `src/components/home/HomeScreen.tsx`, `src/i18n/en.ts`
- Create: `src/app/new/page.tsx`, `src/components/start/StartScreen.tsx`
- Test: `e2e/home.spec.ts`, `e2e/flow.spec.ts`

Match boards `V3Home` and `V3Start`.

- Home: header with calm Bill (44 px) + "splitbill" wordmark and a round Saved friends button (no Theme button); title "Split it<br>with Bill"; Mango hero card linking to `/new` with waving Bill (164 px) overlapping the top, badge "NEW BILL", "Start a new bill", "Snap the receipt, Bill reads it"; "Recent bills" list rows with `CritterStack`, title, "date · currency total", Shared (`#CDEFD9`/`#0B5A33`) or Draft (`#EDE6D8`/`#4A4260`) badge, and the "…" actions button (existing open/duplicate/delete). A published bill whose link expires within 7 days shows the Berry `#C2337A` row with sleeping Bill, "{title} · link expires soon", "In {n} days · extending counts as an update" and an "Extend" button (uses the existing extend action).
- Start (`/new`): back button, "New bill" pill, "How do you want<br>to start?". Mango scan card as a **disabled `<button>`** with receipt Bill, badge "COMING SOON", "Scan the receipt", body "Bill will read the restaurant name, date, currency, items, prices, tax and service. You check it all before it's used." The privacy line under it is left out until Phase 6. "Type it in" card (cream) creates a new bill and goes to Setup, as "New bill" does today. Footer "Either way, you can add or fix items by hand later."

- [ ] **Step 1: Update e2e tests first:** home shows "Start a new bill"; tapping it goes to `/new`; on `/new` the "Scan the receipt" button is disabled (`toBeDisabled()`) and has accessible text containing "coming soon"; "Type it in" lands on Setup ("Step 1 of 5"). Update `flow.spec.ts` to go through `/new`.
- [ ] **Step 2: Run** `npx playwright test e2e/home.spec.ts e2e/flow.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** both screens and strings.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat: V3 home and Start screen (scan coming soon)`

---

### Task 6: Setup ("Who was there?")

**Files:** Modify `src/components/bill/SetupScreen.tsx`, `src/components/bill/CurrencySheet.tsx` (restyle only), `src/i18n/en.ts`. Test: `e2e/flow.spec.ts`.

Match board `V3People` with `source: manual`: header "Step 1 of 5", title "Who was<br>there?" with thinking Bill (112 px); cream card with "Title (optional)", date and currency buttons, note "Your last-used currency. All amounts in this bill will show it."; person tiles in a 2-column grid, each tile `animalStyle(kind).card` background, critter on cream, name, and "Pays by default" under the first person; add card with "Add someone…" input, "Their animal (8 to choose from)" radiogroup of 8 critters (preselected = `nextAnimal` of the bill), and "Quick add:" chips with each saved friend's critter. The edit-person sheet gains the same animal radiogroup (`setPersonAnimal`). Main button "Next: items".

- [ ] **Step 1: e2e:** adding "Ayu" then "Budi" shows fox then bear tiles (critter `aria-label` "fox avatar"/"bear avatar" inside the tile, or a `data-animal` attribute); choosing "owl" in the radiogroup before adding "Citra" gives Citra an owl; the first tile shows "Pays by default".
- [ ] **Step 2: Run** `npx playwright test e2e/flow.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** When adding from Quick add, pass the friend's animal; when typing, pass the selected one and record it on the friend.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: V3 setup with animal avatars`

---

### Task 7: Items ("What did we eat?")

**Files:** Modify `src/components/bill/ItemsScreen.tsx`, `src/i18n/en.ts`. Test: `e2e/flow.spec.ts`.

Match board `V3Items`: title "What did we eat?", big subtotal "{amount}" + "subtotal · {n} items"; a row with the "Add item" button (ink/white pill) on the right; item cards (cream, 26 px radius) with name, note ("Pick who had this" in warn red / "{qty} × {price} · " prefix / one name / "{amount} each"), total, and person chips with critters (pressed = filled ink), plus a dashed "Everyone" chip. Unassigned cards get a 2.5 px dashed warn border. When blocked: thinking Bill banner "1 item needs someone. Who had the {item}?" / "{n} items need someone. Tap who had them." above the disabled "Assign every item to continue".

- [ ] **Step 1: e2e:** with one unassigned "Sate", the banner reads "1 item needs someone. Who had the Sate?" and the main button is disabled; assigning it enables "Next: extras & who paid".
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** `feat: V3 items screen`

---

### Task 8: Extras & who paid

**Files:** Modify `src/components/bill/ExtrasScreen.tsx`, `src/i18n/en.ts`. Test: `e2e/flow.spec.ts`.

Match board `V3Charges`: title "Extras &<br>who paid" with receipt Bill and "Total {amount}"; "Tax & service" card with rows ("Service · 5%", amount), dashed "+ Add charge", tax toggle; "Discounts" card ("None yet · % or fixed, with a label", "+ Add"); "Receipt total ({currency})" card with the match status in ok/bad colors; "Who paid?" card with a segmented control "One person" / "Several people paid", critter radio chips for one payer plus "{name} paid the whole bill, whatever the total becomes.", or amount rows with critters and the warn status "Paid so far {paid} of {total} · {diff} short".

- [ ] **Step 1: e2e:** the segmented control has `aria-pressed` states; switching to "Several people paid" shows one amount input per person, each labelled with the person's name.
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** `feat: V3 extras and payer screen`

---

### Task 9: Summary ("Here's the damage!")

**Files:** Modify `src/components/bill/SummaryScreen.tsx`, `src/components/bill/PersonCard.tsx`, `src/i18n/en.ts`. Test: `e2e/flow.spec.ts`.

Match board `V3Summary`: title "Here's the<br>damage!" with Bill (party when settlement is final, think when not), "Total {amount}"; not-final warn box "Payments are {diff} short of the total, so who-pays-whom is not final yet." + link "Fix payments"; person cards in `animalStyle(kind).card` with critter, name, total, one-line breakdown "Item ½ amount · … · Service amount · Tax amount", and a balance pill ("Paid {x} · Owes {y} more" in translucent ink; "Paid {x} · Gets back {y}" in solid ink). "Who pays whom" card with critter, "{from} → {to}", amount, and a "not final yet" badge when held.

- [ ] **Step 1: e2e** with the §8 example: Dewa's card shows "IDR 51.975"; the settlement card lists "Dewa → Ayu"; Bill has the label "Bill the toucan celebrating".
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** `feat: V3 summary screen`

---

### Task 10: Share screen, bill image and view-link panel

**Files:** Modify `src/components/share/ShareScreen.tsx`, `src/components/share/BillCard.tsx`, `src/components/share/PublishPanel.tsx`, `src/i18n/en.ts`. Test: `e2e/publish.spec.ts`, `e2e/flow.spec.ts`.

Match board `V3Share`: title "Send it to the group"; tilted preview (−3°) of the generated PNG; caption "Preview · the image is always light so it reads well in chat"; three tiles (Save image, Copy as text, Send text on WhatsApp); link card: no link → "Want a link too?" + "Optional" + "Friends can open it to see their breakdown. It puts a read-only copy (names and amounts) on our server for 90 days." + outlined "Create view link"; live → link field with "Copy link", meta line, and Update / Extend / Unpublish (red); changed → warn box "You changed the bill after sharing. Update the link, then share the new image." and Update filled. Main sticky button "Share image".

`BillCard` (1080 px wide PNG, always light): Leaf header with party Bill, title, "date · currency total"; 2-column grid of person tiles in their animal card color with critter, name and total, then per-person item lines below (keep FR-22 content: items with portions, subtotal, share of charges); ink settlement block; bill totals; footer "Details: {link}" or "Made with Split Bill". Long bills grow taller (FR-25).

- [ ] **Step 1: e2e:** the no-link state shows "Want a link too?"; after "Create view link" the link field and "Unpublish" appear; editing the bill afterwards shows the changed warning. Keep the existing NFR-8 image timing check passing.
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** `feat: V3 share screen and bill image`

---

### Task 11: Public view page

**Files:** Modify `src/components/view/BillView.tsx`, `src/app/b/[slug]/page.tsx`, `src/app/b/[slug]/not-found.tsx`, `src/i18n/en.ts`. Test: `e2e/publish.spec.ts`.

Match board `V3View`. The view page uses Leaf, light or dark following the system. "View only" pill + "splitbill"; header with date · people, title, total and waving Bill; "Find your name to see what you owe and why."; one `<details>` per person in their animal card color (critter from the snapshot's `animal`, falling back to `ANIMALS[index % 8]`), summary row with name and amount, breakdown lines, balance pill ("Owes {x} · pay {name}" / "Paid {x} · gets back {y}"); "Who pays whom" + totals card; footer "Last updated … · Available until …" and "Pay each other directly. Split Bill never handles money." Gone state: sleeping Bill (200 px), "This bill is no longer available", body, and "Split your own bill" linking to `/`.

- [ ] **Step 1: e2e:** a published bill's view page shows each person's name inside an expandable section; an unpublished link shows "This bill is no longer available" and a "Split your own bill" link.
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS). Keep the view-page Open Graph tags and `noindex`.
- [ ] **Step 5: Commit** `feat: V3 public view page`

---

### Task 12: Saved friends screen

**Files:** Modify `src/components/friends/FriendsScreen.tsx`, `src/i18n/en.ts`. Test: `e2e/home.spec.ts`.

- Friends (board `V3Friends`, Cocoa): title "Saved<br>friends" with waving Bill, "{n} names, on this phone only", search field "Search names", list rows with critter on its tint, name, "Added {n} time(s)"; tap a row opens the existing rename/delete sheet, which gains the animal radiogroup. Footer "Most-used names show first as Quick add chips. Renaming here doesn't change past bills."

- [ ] **Step 1: e2e:** typing in "Search names" filters the list; changing a friend's animal in the sheet updates the row's critter.
- [ ] **Step 2–4:** run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** `feat: V3 friends and theme screens`

---

### Task 13: Full verification

**Files:** Modify `e2e/a11y.spec.ts` (add `/new`), `e2e/perf.spec.ts` only if routes changed.

- [ ] **Step 1:** add `/new` to the axe screen list in light and dark.
- [ ] **Step 2: Run** `npm run check && npx playwright test`
      Expected: lint, typecheck, format and unit tests pass; all e2e pass, including axe with no violations and perf budgets (LCP < 2.5 s app, < 1.5 s view page). If the fonts push LCP over budget, subset them (`subsets: ["latin"]`) and preload only Fredoka 700.
- [ ] **Step 3:** `npm run build` — Expected: build succeeds.
- [ ] **Step 4: Commit** any test-only fixes: `test: cover the Start screen in a11y checks`
