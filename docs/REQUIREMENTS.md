# Split Bill Web App: Requirements

_v1.3 · 2026-12-22 · Live at https://split-bill-blue.vercel.app. v1.1 (2026-11-29) recorded how the MVP was actually built, moved the UI to design Version 3 "Bill & friends" (animal avatars, Start screen, no theme picker) and added the receipt scan (§5.12). v1.2 adds payment details and paid status (§5.13), a sharper share image and assign on add. v1.3 is the redesign: new colours without green, one plain card style, smaller sizes, 16 animals with something to wear, and starting a bill straight from Home._

## 1. Overview

A mobile-first web app where **one person (the owner)** enters a bill, assigns each item to the people who ordered it, and shares the result with the group in WhatsApp (or any chat app) as:

1. a **bill image** for the whole group, and
2. an optional **view link** that friends can open to see the bill (read-only).

Friends don't need an account or the app to see what they owe. The app does not process payments; people pay each other outside the app.

### Goals

- Go from receipt to a shared image in about 2 minutes, on a phone. With the receipt scan (v1.1), under 1 minute for a typical receipt.
- No sign-up for anyone.
- Every friend can see what they owe and why, from the image or the link.
- Calculations are exact. Per-person totals always add up to the bill total.

### Non-goals

- Friends editing or claiming items. Only the owner edits.
- User accounts or long-term balances between friends.
- In-app payments and currency conversion. (Payment details on the view page were added in v1.2; see 5.13.)

## 2. Users

| Role    | Description                                                                                   |
| ------- | --------------------------------------------------------------------------------------------- |
| Owner   | Creates and edits the bill on their own phone. The only person who can change it.             |
| Friends | Receive the image and link in a chat. Can open the link to view the bill, but cannot edit it. |

## 3. Core Concepts

- **Bill**: title, date, currency, people, items, charges, discounts, who paid, optional receipt total. (There is no separate "place" field; the owner puts the place in the title, e.g. "Dinner at Warung X".)
- **Person**: display name, unique within the bill (trimmed, case-insensitive), and a look: one of 16 **animals** plus, optionally, **something to wear** (glasses, bow, cap, flower, headphones or an orange).
- **Item**: name, unit price, quantity, and **one or more** assigned people.
- **Charge**: tax or service charge, as a % or a fixed amount, with an optional label (e.g. "PB1").
- **Discount**: a % or a fixed amount, with an optional label (e.g. "voucher").
- **Payment**: either one person paid the whole bill, or several people paid set amounts.
- **Saved friend**: a name, its look and payment details, stored on the owner's device for quick reuse.
- **Scan draft** (v1.1): items and extras read from a receipt photo, which the owner reviews before they are added to the bill.

## 4. User Flow

The owner flow has 5 steps, shown as "Step n of 5" in the header.

**Home** asks how to begin: **Scan receipt** (photo → Bill reads it → review → the bill is pre-filled) or **Type it in**.

1. **Setup**: people (tap saved friends or type new names; each person gets an animal), then the bill's title (optional), date and currency.
2. **Items**: type items in (or check the ones the scan filled in). Then tap people to assign each item.
3. **Who paid**: who paid (default: the first person on the bill paid everything), then tax, service, discounts and an optional receipt-total check.
4. **Summary**: check the per-person breakdown and who pays whom.
5. **Share**: preview the image and share it. Optionally create a view link.

## 5. Functional Requirements

### 5.1 Bill setup

- FR-1: Create a bill with a title (if left empty, shown as "Bill <date>", e.g. "Bill 20 Nov 2026"), a date (default today), and a currency.
- FR-2: Currency is picked from a searchable ISO 4217 list in a bottom sheet. The last-used currency is the default. Amounts use the currency's decimal places (IDR 0, USD 2, JPY 0).
- FR-3: Add, rename, and remove people. Names must be unique within the bill. Removing a person who has items asks for confirmation and says how many items they will be taken off.
- FR-3a: At least one person is needed to continue to Items.
- FR-3b: Each new person gets the next animal not yet used on the bill, in the order fox, bear, cat, frog, panda, bunny, owl, koala, tiger, penguin, pig, chick, monkey, elephant, capybara, axolotl (repeating after 16). Tapping a person opens a sheet to change the animal and something to wear, or **Surprise me** picks both. A saved friend brings their look. Looks are shown on every screen, the bill image and the view page, and are published with the bill. Whoever paid the bill wears a crown, and whoever has paid their share back wears a party hat; both follow from the bill and are never stored.

### 5.2 Saved friends

- FR-4: Every name added to a bill is saved on the device automatically.
- FR-5: When adding people, saved friends appear under "From your friends", most frequently used first. Tap a chip to add that person. Typing filters the list.
- FR-6: The owner can rename saved friends, change their look and payment details, or delete them on the "Your friends" screen. Renaming does not change past bills.

### 5.3 Items

- FR-7: Add, edit, and delete items with name, unit price, and quantity (whole number, default 1). Item total = price × qty. Editing happens in a bottom sheet; "Save and add another" keeps it open for the next item. A deleted item can be undone until the owner saves another item or leaves the screen.
- FR-8: The running subtotal is always visible.
- FR-8a: Items can also come from a receipt scan (§5.12). Scanned items land in the same list and are edited the same way.

### 5.4 Assigning items

- FR-9: The owner assigns each item to **one or more** people by tapping their faces.
- FR-10: **Shared item rule:** an item assigned to several people is split **evenly among only those people**.
  - _Example:_ 4 people (A, B, C, D). "Nasi Goreng 50.000" is assigned to A and B. A pays 25.000 and B pays 25.000. C and D pay nothing for that item.
- FR-11: An "All" shortcut assigns an item to all people.
- FR-12: Unassigned items are flagged ("Who had this?") and stay on top, and the main button counts them ("2 to assign") and goes to the next one when tapped. The owner can't continue past Items, or share, while any item is unassigned. At least one item is needed to continue.

### 5.5 Tax, service charge & discounts

- FR-13: Any number of charges and discounts, each as a % or a fixed amount, with an optional label.
- FR-14: Calculation order: subtotal → discounts → service charge → tax. By default, tax is calculated on (discounted subtotal + service); a toggle "Tax on items only" uses the discounted subtotal only.
- FR-15: Charges and discounts are distributed **in proportion to each person's item subtotal**. A fixed discount can instead be split equally between people who have items (see decision 13).
- FR-15a: A discount bigger than the items is capped at the subtotal, with a note.
- FR-16: Optional "receipt total" field. The app says whether its total matches, or how much lower or higher it is, so the owner can fix it. A receipt scan fills this field in automatically (§5.12).

### 5.6 Payers & settlement

- FR-17: Record who paid. Default: one person (the first person on the bill) paid the whole bill, whatever the total becomes. The owner can pick a different person, or switch to "Several people" and enter amounts.
- FR-18: With several payers, the screen says whether payments add up, how much is left to add, or how much is too much. One tap ("Budi paid the rest") fills in what is missing.
- FR-19: For each person, balance = paid − owed, shown as "Gets back …", "Owes …", or "All square". Transfers marked paid (FR-54) lower what is left, down to "All settled".
- FR-20: The app produces a settlement list with as few transfers as possible, e.g. "C → A: 40.425". If payments don't add up to the total, the settlement is held back and marked "not final yet".

### 5.7 Bill image

- FR-21: The owner can generate **one image for the whole group** as a PNG, sized for phones (portrait, about 1080 px wide), rendered at up to 2× for sharp text (lower for very long bills so iPhones can still draw it).
- FR-22: The image contains:
  - Title, date, currency
  - **Per person:** their items (shared items marked with a portion, e.g. "Nasi Goreng ½"), item subtotal, share of tax/service/discount, and **total owed** in large text
  - Bill totals: subtotal, discount, service, tax, grand total
  - **Settlement:** under each name, whom they pay ("Pays Ayu"); the amount is added whenever it differs from that person's total
  - Footer: the view link as short text if one exists, otherwise "Split with Bill · splitbill" (no QR code)
- FR-23: No payment details (bank accounts, e-wallet numbers) appear on the image or in the share text. Since v1.2 they may appear on the **view page** only, when the owner added them for a person who receives money (FR-52 – FR-56).
- FR-24: A preview is shown before sharing.
- FR-25: Long bills still produce a readable image: a taller image, never tiny text.

### 5.8 View link

- FR-26: On the Share screen, the owner can **create a view link** (an explicit, optional step with a one-line privacy note). The bill is then published and gets a short, unguessable read-only link (e.g. `https://<domain>/b/k3x9Qm2p7Z`). Sharing the image works without a link.
- FR-27: The view page shows the same information as the image, with the same mobile-first layout. Each person's section can be expanded to see the detailed breakdown.
- FR-28: The view page has no editing controls. It needs no login and uses no tracking.
- FR-29: If the owner edits the bill after publishing, the Share screen says the bill changed and offers **Update link**. The link stays the same and shows when it was last updated. The image has to be regenerated and shared again.
- FR-30: The owner can unpublish a bill, after which the link shows "This bill is no longer available". The copy on the phone stays.
- FR-31: Published bills expire **90 days after the last publish or update** and are then deleted from the server. Every update resets the 90-day timer.
  - _Why 90 days:_ most bills are settled within days, but trips and group events often take weeks. 90 days covers that, while still deleting old personal data instead of keeping it forever.
- FR-31a: The view page shows the expiry date ("Link works until 18 Feb 2027"). In the app, the owner sees a "Link expires soon" note in the last 7 days and can extend it with one tap (which counts as an update).
- FR-31b: After expiry or unpublishing, the link shows "This bill is no longer available". The owner's local copy is not affected and can be published again as a new link.
- FR-31c: Publishing errors each have a clear message: no connection, too many tries, server not set up, server not working right now, link no longer exists, or this phone can't change the link.

### 5.9 Sharing

- FR-32: **Share image** opens the phone's share sheet (Web Share API) with the image attached and a short message, e.g. "Bill: Dinner at Warung X. Details: <link>" (the link part only when a view link exists).
- FR-33: **Fallbacks:** "Save image" and "Copy link" are always offered. "WhatsApp text" (a `wa.me` text share) is the last resort.
- FR-34: **Copy as text:** a plain-text summary formatted for WhatsApp (using `*bold*`): title, date, each person's total, the grand total, who pays whom, and the link if there is one.

### 5.10 Saving & history

- FR-35: The current bill is saved on the device automatically, so a refresh or closing the tab loses nothing.
- FR-36: The home screen lists recent bills on this phone (open, duplicate, delete), each with its total and how far along it is: "Draft", "Not final", "1 of 3 paid", "All paid" or "All square", plus a link icon on published bills. Deleting a published bill warns that its link stays active until it expires or is unpublished. A duplicate is a new bill without the original's link.
- FR-37: The editable bill lives only on the owner's device. The server stores only the published read-only copy.
- FR-38: The owner's right to update or unpublish a bill is proven by a secret token stored on their device when the bill is first published. If the device data is lost, the owner can no longer update that link (it expires as normal).

### 5.11 Rounding

- FR-39: All math uses integer minor units (never floating point) and rounds to the currency's smallest unit.
- FR-40: Rounding remainders are distributed so per-person totals add up **exactly** to the grand total. Leftover units go to the people with the largest fractional parts.

### 5.12 Receipt scan (v1.1)

The owner takes a photo of the receipt, and an AI model reads it into the bill's title, date, currency, items and extras. The owner always reviews the result before it is used. Manual entry stays available at all times.

**Capture**

- FR-41: **Home** offers two ways to start a bill: **Scan receipt** (with a short privacy note under it, see FR-49) and **Type it in**. Scanning uses `<input type="file" accept="image/*">` without a `capture` attribute, so the phone offers both **take a photo** and **choose from the gallery** (with `capture`, iPhone and Android open the camera only).
- FR-42: The photo is resized in the browser to about 1600 px on the long side and compressed to JPEG before upload (target under 1.5 MB), so scanning is fast on mobile data.

**Recognition**

- FR-43: The photo is sent to the app's own server (`POST /api/scan`), which asks **Google Gemini** (a Flash model on the free tier) to read it. The server asks for structured JSON:
  - `place` (restaurant or shop name) and `date` if printed
  - `items[]`: `name`, `quantity`, `unitPrice`
  - `service`, `tax`: amount and, if printed, the percentage
  - `discounts[]`: label and amount
  - `total` printed on the receipt
  - `currency` if visible
    Prices are converted to integer minor units for the bill's currency (FR-39). Lines that are not items (table number, cashier, payment method, change) are ignored.
- FR-44: While scanning, the screen shows a progress state ("Reading the receipt…", with Bill holding a receipt) that can be cancelled. A scan should finish within about 10 seconds.

**Review before use**

- FR-45: Results open in a **review sheet** ("Check what I read"), not straight into the bill. It shows the restaurant name (becomes the bill title), date and currency, then the item rows. Tapping a row opens it to edit or remove (name, qty, unit price), and rows can be added. Rows the model was unsure about are yellow and ask one question (e.g. "Is it really 4?", with − and + right there). Rows that can't be used yet are red.
- FR-46: The review sheet lists service, tax and the printed total, and shows whether items + extras match it, using the same wording as FR-16.
- FR-47: **Looks right** creates the bill with the title, date and currency, adds the items as unassigned (so FR-12 asks the owner to assign them), adds tax, service and discounts to Extras as fixed amounts (or as % when the percentage was printed), and fills in the receipt total. It then opens Setup, which says "Filled in from your receipt: title, {n} items, service and tax." so the owner adds the people next. **Discard** goes back to Home.
- FR-48: If the receipt's currency differs from the owner's last-used currency, the review sheet says so. The app does not convert amounts.

**Privacy, limits and failure**

- FR-49: Privacy note on the scan button: the photo is sent to our server and to Google to read it, and is not stored by the app. Google's free tier may use submitted content to improve its products; the note links to a short explanation.
- FR-50: The server never stores the photo and never logs its contents or the parsed text.
- FR-51: If the scan fails, the owner sees a short message with Bill, "Nothing was added to your bill", a retry button where it helps, and **Type it in instead**:
  - receipt unreadable: "Bill couldn't read that one" · "Try another photo"
  - nothing found: "No items found" · "Try another photo"
  - no connection: "No connection" · "Try again"
  - too many scans in a short time (hourly per-person limit, or the provider's per-minute limit): "Lots of scans just now" · "Try again"
  - daily limit reached: "No more scans today" (no retry)
  - service down: "Scanning isn't working right now" · "Try again"

### 5.13 Payment details and paid status (v1.2)

- FR-52: Each saved friend can have up to 3 payment methods (bank or e-wallet name, account or phone number, optional account name), edited on the Friends page. Numbers allow digits, spaces, "-" and "+".
- FR-53: When a saved friend is added to a bill, their payment details are copied in. In step 3 the owner can edit the details of whoever paid; the change is saved on the bill and on the saved friend. A note says the details show only on the view link, never on the image.
- FR-54: On the Summary, the owner can mark each settlement transfer as **Paid**, with an "X of Y paid" count. For a published bill the link is updated right away, one update at a time with the latest marks; if that fails, the mark stays on the phone and the owner is told why (no connection, too many updates, link gone, server down) and to update the link from Share. An answer for a link that was removed meanwhile is ignored. Only the phone that published the bill can change the link (FR-38).
- FR-55: A paid mark belongs to one transfer (who, to whom, how much). If an edit changes that transfer, the mark is removed. A duplicated bill starts with no marks. While the settlement is not final (payments don't add up, items unassigned, or the receipt total doesn't match), marks are kept but not shown, so typing an amount never wipes them.
- FR-56: On the view page, friends tap their own name. Their card says whom to pay ("Pay Ayu") and shows the amount and that person's accounts, each with a **Copy** button (numbers are copied without spaces or dashes). Once marked paid it says "Paid Ayu ✓" instead. Nobody else's details are published. Like the owner's Summary, the view page says "Not final yet" and shows no amounts to pay while payments or the receipt total don't match (the receipt total is published for this).

## 6. Non-Functional Requirements

### 6.1 Mobile-first UX

- NFR-1: Designed for screens 360–430 px wide first. On desktop the app is a centered single column.
- NFR-2: Tap targets at least 44×44 px. The main action is a sticky button at the bottom of the screen; when it is disabled, it says why (e.g. "Add at least one person to continue").
- NFR-3: Price inputs open the numeric keypad (`inputmode="decimal"`).
- NFR-4: Supports recent iOS Safari and Android Chrome. Installable as a PWA. Once loaded, editing needs no connection (all data is local); publishing and scanning need a connection. Since v1.1 a service worker also lets the app open with no connection after one online visit; a published bill or unknown page shows "You're offline".
- NFR-5: There is no theme picker. Each screen has its own fixed color, and none is green (ocean `#016697`: Home, scan, view page and message pages; cobalt `#285CAD`: Setup and Your friends; indigo `#4D52AF`: Items; violet `#6848A7`: Who paid; plum `#823E91`: Summary; berry `#98346A`: Share). Every person card is the same plain card; a person's color is only behind their face. Colors have one job each: orange for the main action, dark ink for text and what is selected, light blue for paid or correct, yellow for "needs you", red for removing and errors. Dark mode follows the system and uses a dark ground tinted with the screen's color. Sizes: 34 px (Home title), 28 (screen titles), 22 (amounts), 18 (headings), 16 (text), 14 (details), 12 (small print); buttons 52 px, or 44 px for smaller ones. Titles and amounts use Fredoka, everything else Nunito. The generated image always uses a light theme, so it reads well in chat.
- NFR-6: The view page loads fast in WhatsApp's in-app browser and shows a link preview (title, total and number of people) using Open Graph tags.

### 6.2 Performance

- NFR-7: First load under 2.5 s on a mid-range phone over 4G. The view page loads under 1.5 s. Both are checked in end-to-end tests.
- NFR-8: Recalculation feels instant. The image is generated in under 2 s for up to 30 people and 100 items.
- NFR-8a: A receipt scan (resize, upload, read) finishes in about 10 s on 4G for a typical receipt.

### 6.3 Quality

- NFR-9: All split math lives in one pure, unit-tested module, shared by the editor, the image, and the view page. Tests cover shared items, proportional charges and discounts, rounding, multiple payers, and settlement.
- NFR-9a: Turning the model's reply into a scan draft (checking it, converting prices to minor units) is a pure, unit-tested function. The AI provider sits behind one small module so it can be swapped without touching the rest of the app.

### 6.4 Privacy & security

- NFR-10: The server stores only what's needed to show a published bill: names, items, amounts, the receipt total if the owner typed one (so the link can say the split isn't final yet), the transfers marked paid, and payment details for people who receive money when the owner added them (FR-23, FR-52 – FR-56). Receipt photos are never stored.
- NFR-11: Link IDs are random and long enough that they can't be guessed. The view page is excluded from search engines (`noindex`), and bill links are not sent as a referrer.
- NFR-12: Publishing, updating and scanning are rate-limited per caller (publish 10 per hour, update/unpublish 60 per hour, scan 10 per hour), and scanning also has an app-wide daily cap so the Gemini free tier is never exceeded. No cookies, and nobody is followed or identified (NFR-12c).
- NFR-12a: Input limits: 50 people, 300 items, 20 charges or discounts, 100 characters per text field, 100 000 bytes per publish request; scan uploads are images only, at most 4 MB.
- NFR-12c: Anonymous usage counts, on the live site only. **Visits:** Vercel Web Analytics (no cookies; page address without query), never loaded or sent on a published bill (`/b/…`). **Daily totals:** bills started, receipts read and links created, as one number per day in Redis (`usage:YYYY-MM`), deleted after about 13 months. No names, amounts, bill contents, link addresses or IP addresses are stored with them. The scan privacy sheet says so.
- NFR-12b: API keys and store credentials stay on the server. If the store or the AI service fails, the API answers `503` with a clear error, and the app says "not working right now".

### 6.5 Language & accessibility

- NFR-13: The UI is in English only. Text is kept in one file so other languages can be added later.
- NFR-14: WCAG 2.1 AA contrast and screen-reader labels, checked with axe on every screen in light and dark.

## 7. Screens (mobile)

The app's mascot is **Bill the toucan**, drawn in six poses: wave, think, receipt, party, calm and sleep. Each person is shown as their animal: sitting at the table on Setup, standing on the button on Share, and as a face elsewhere.

1. **Home**: a card with **Scan receipt** and **Type it in** (with the privacy note and a "How it works" sheet), a "link stops soon" note with Extend, recent bills (faces, total, status, open / duplicate / delete), and a link to Your friends.
2. **Scan** (opens over Home): "Reading the receipt…" (cancellable) → **review** (title and date, item rows, unsure rows highlighted, receipt-total check, currency note, "Looks right" / "Discard") → Setup. Error states per FR-51.
3. **Setup** (step 1, "Who was there?"): a table with a chair per person, add a name, saved friends, and the bill's details (title, date, currency) in a sheet; person sheet with name, animal, something to wear and where to pay them.
4. **Items** (step 2, "What's on the bill?"): item cards with running subtotal, **Add item**, faces to tap and "All", unassigned items on top; item sheet.
5. **Who paid** (step 3): who paid (one person or several) and where to pay them, then rows that open a sheet each for tax & service, discounts and the receipt total.
6. **Summary** (step 4, "Here's the damage!"): bill total, who pays whom with **Mark paid**, then a card per person that opens to show items, discount, service, tax and what they paid.
7. **Share** (step 5, "Send it to the group"): image preview; Share image / Save image / Copy as text / WhatsApp text; view link panel (create, copy, update, extend, unpublish).
8. **Your friends**: search, rename, change the look or payment details, or delete saved friends.
9. **View page (public)**: the read-only bill friends open from the link, or "This bill is no longer available".

## 8. Worked Example

4 people: A, B, C, D. Currency IDR. A paid the whole bill.

| Item        | Price  | Assigned to | Per person  |
| ----------- | ------ | ----------- | ----------- |
| Nasi Goreng | 50.000 | A, B        | 25.000 each |
| Mie Ayam    | 30.000 | C           | 30.000      |
| Sate        | 40.000 | D           | 40.000      |
| Es Teh ×4   | 20.000 | Everyone    | 5.000 each  |

Subtotal 140.000. Service 5% = 7.000. Tax 10% on (subtotal + service) = 14.700. **Total 161.700**.

| Person    | Items   | Service + tax share | Owes        |
| --------- | ------- | ------------------- | ----------- |
| A         | 30.000  | 4.650               | 34.650      |
| B         | 30.000  | 4.650               | 34.650      |
| C         | 35.000  | 5.425               | 40.425      |
| D         | 45.000  | 6.975               | 51.975      |
| **Total** | 140.000 | 21.700              | **161.700** |

Settlement shown on the image and view page: B → A 34.650 · C → A 40.425 · D → A 51.975.

With a scan, the owner photographs this receipt, the review sheet shows the four items, service 7.000 (5%), tax 14.700 (10%) and "Matches the receipt" against the printed total 161.700, and "Add to bill" fills Items and Extras. The owner then assigns the four items.

## 9. Tech Stack (as built)

- **App:** Next.js 16 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS 4. The editor runs fully in the browser. Installable via a web app manifest. A hand-written service worker (`/sw.js`, source in `src/lib/offline/worker.ts`) stores the app's pages and build files per deploy, so the app opens offline.
- **Local storage:** IndexedDB for bills, saved friends and settings (current bill, last-used currency).
- **Published bills:** Upstash Redis, read-only snapshots with a 90-day TTL (expired bills delete themselves; no cron).
- **API:** `POST /api/bills` (publish), `PUT /api/bills/:slug` (update), `DELETE /api/bills/:slug` (unpublish; update and unpublish need the owner's token). v1.1 adds `POST /api/scan`.
- **Receipt scan:** Google Gemini API (Flash model, free tier), called only from the server. Environment variables `GEMINI_API_KEY` (required), `GEMINI_MODEL` (default `gemini-flash-lite-latest`) and `SCAN_DAILY_LIMIT` (default 200). The call uses Gemini's REST API with a JSON response schema, without an SDK. Rate limits with `@upstash/ratelimit`.
- **Image generation:** a hidden "bill card" component rendered to PNG with `html-to-image`, shared with `navigator.share({ files })`.
- **Testing:** Vitest (unit), Playwright (end-to-end at phone sizes, accessibility with axe, performance budgets).
- **Hosting:** Vercel.

## 10. Decisions Log

| #   | Decision                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Only the owner edits. Friends get the image and a read-only link.                                                                                                                                               |
| 2   | Shared items are split evenly among the people assigned.                                                                                                                                                        |
| 3   | No payment details on the image. (v1.2: on the view page only, for receivers; FR-23.)                                                                                                                           |
| 4   | One image for the whole group (no per-person images).                                                                                                                                                           |
| 5   | UI language is English only.                                                                                                                                                                                    |
| 6   | Receipt scan is moved to v1.1.                                                                                                                                                                                  |
| 7   | Saved friends are in the MVP.                                                                                                                                                                                   |
| 8   | View links expire 90 days after the last update, and the owner can extend them.                                                                                                                                 |
| 9   | The image shows the link as text only, no QR code.                                                                                                                                                              |
| 10  | MVP is local-first (editing works without a connection once loaded); full service-worker offline is v1.1 (built).                                                                                               |
| 11  | Service charge and "tax on subtotal only" both use the subtotal after discounts.                                                                                                                                |
| 12  | Person names are trimmed and unique case-insensitively.                                                                                                                                                         |
| 13  | An equally split fixed discount covers only people with items, capped at each person's item subtotal; any excess is spread proportionally across the others.                                                    |
| 14  | Hosting on Vercel; published bills in Upstash Redis with a 90-day TTL (no cleanup cron).                                                                                                                        |
| 15  | Link slugs are 10 random base62 characters; the owner token is 32 random bytes, stored only as a SHA-256 hash.                                                                                                  |
| 16  | ~~UI follows design Version 2 (Bento)~~ Replaced by 26.                                                                                                                                                         |
| 17  | ~~In-app theme picker~~ Replaced by 29.                                                                                                                                                                         |
| 18  | No owner name or profile. The default payer is the first person on the bill.                                                                                                                                    |
| 19  | Charges and payer share one screen, so the owner flow has 5 steps.                                                                                                                                              |
| 20  | Creating a view link is an explicit step on the Share screen, not automatic; the image can be shared without a link.                                                                                            |
| 21  | No separate "place" field; the place goes in the title.                                                                                                                                                         |
| 22  | Store or AI failures return `503` with a clear error, never a bare `500`.                                                                                                                                       |
| 23  | Receipt scan uses Google Gemini (Flash, free tier) through a server route, instead of the Claude API or on-device OCR, to keep the scan free.                                                                   |
| 24  | Scan results always go through a review sheet; scanned items are added unassigned and never replace existing items.                                                                                             |
| 25  | Receipt photos are never stored or logged; the privacy note says Google's free tier may use them to improve its products.                                                                                       |
| 26  | UI follows design Version 3 "Bill & friends" (Bill the toucan, animal avatars, jungle palette, Fredoka + Nunito). Replaces 16.                                                                                  |
| 27  | Each person has an animal avatar; it is saved with friends and published with the bill.                                                                                                                         |
| 28  | The Start screen ships before the scan, with the scan card disabled ("Coming soon") until v1.1. Done: the card is enabled in v1.1.                                                                              |
| 29  | No theme picker: each screen has its own fixed color; dark mode follows the system. Replaces 17.                                                                                                                |
| 30  | The scan starts from the Start screen and fills the title, date and currency as well as items and extras, before the people are added.                                                                          |
| 31  | The default scan model is Gemini Flash-Lite (`gemini-flash-lite-latest`), whose free tier allows more requests per day than Flash; `GEMINI_MODEL` and `SCAN_DAILY_LIMIT` change the model and the app-wide cap. |
| 32  | The v1.3 redesign has no green screens and one plain card style for everyone; person colors stay behind the faces. Replaces the jungle palette of 26.                                                           |
| 33  | No separate Start screen: Home offers scanning and typing directly. The old `/new` address goes to Home. Replaces 28 and the first part of 30.                                                                  |
| 34  | The crown (paid the bill) and party hat (paid back) are worked out from the bill, never saved or published on their own.                                                                                        |
| 35  | Usage is counted anonymously (NFR-12c) so the owner can see whether the app is used. The view page stays without tracking (FR-28).                                                                              |

## 11. Release Plan

- **MVP (v1.0, live):** setup, saved friends, manual items, assignment with shared items, tax/service/discount, payers and settlement, group image, view link, WhatsApp share, local history, installable app.
- **v1.0.1 (design):** Version 3 "Bill & friends" look, animal avatars, Start screen with the scan card disabled, theme picker removed.
- **v1.1:** receipt scan with Gemini and a review screen (§5.12, built), offline support with a service worker (built).
- **v1.2:** payment details on the view link and paid status (§5.13), share image at up to 2×, assign on add (built).
- **v1.3 (redesign):** new colors and sizes, 16 animals with something to wear, starting from Home, tap-your-name view link, undo and other UX fixes (built).
- **Later:** custom portions for shared items, more languages.
