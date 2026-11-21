# Split Bill Web App: Requirements

_v1.0 · 2026-11-20_

## 1. Overview

A mobile-first web app where **one person (the owner)** enters a bill, assigns each item to the people who ordered it, and shares the result with the group in WhatsApp (or any chat app) as:

1. a **bill image** for the whole group, and
2. a **view link** that friends can open to see the bill (read-only).

Friends don't need an account or the app to see what they owe. The app does not process payments; people pay each other outside the app.

### Goals

- Go from receipt to a shared image in about 2 minutes, on a phone.
- No sign-up for anyone.
- Every friend can see what they owe and why, from the image or the link.
- Calculations are exact. Per-person totals always add up to the bill total.

### Non-goals (v1)

- Friends editing or claiming items. Only the owner edits.
- User accounts or long-term balances between friends.
- In-app payments, payment details on the bill, and currency conversion.

## 2. Users

| Role    | Description                                                                                   |
| ------- | --------------------------------------------------------------------------------------------- |
| Owner   | Creates and edits the bill on their own phone. The only person who can change it.             |
| Friends | Receive the image and link in a chat. Can open the link to view the bill, but cannot edit it. |

## 3. Core Concepts

- **Bill**: title / place, date, currency, people, items, charges, discounts, payers.
- **Person**: display name, unique within the bill.
- **Item**: name, unit price, quantity, and **one or more** assigned people.
- **Charge**: tax or service charge, as a % or a fixed amount.
- **Discount**: a % or a fixed amount.
- **Payer**: a person who actually paid, and how much.
- **Saved friend**: a name stored on the owner's device for quick reuse.

## 4. User Flow

1. **New bill**: enter a title (optional), pick the currency, add people (tap saved friends or type new names).
2. **Items**: type items in, then tap people to assign each item.
3. **Extras & who paid**: tax, service, discounts, optional receipt-total check, and who paid (default: the first person on the bill paid everything).
4. **Summary**: check the per-person breakdown.
5. **Share**: generate the image and view link, preview, and share to WhatsApp.

## 5. Functional Requirements

### 5.1 Bill setup

- FR-1: Create a bill with a title (default "Bill <date>"), a date (default today), and a currency.
- FR-2: Currency is picked from a searchable ISO 4217 list. The last-used currency is the default. Amounts use the currency's decimal places (IDR 0, USD 2, JPY 0).
- FR-3: Add, rename, and remove people. Names must be unique within the bill. Removing a person unassigns them from their items, with a confirmation prompt.

### 5.2 Saved friends

- FR-4: Every name added to a bill is saved on the device automatically.
- FR-5: When adding people, saved friends appear as chips, most frequently used first. Tap a chip to add that person. Typing filters the list.
- FR-6: The owner can rename or delete saved friends in a "Friends" screen. Changing a saved name does not change past bills.

### 5.3 Items

- FR-7: Add, edit, and delete items with name, unit price, and quantity (default 1). Item total = price × qty.
- FR-8: The running subtotal is always visible.

### 5.4 Assigning items

- FR-9: The owner assigns each item to **one or more** people by tapping name chips.
- FR-10: **Shared item rule:** an item assigned to several people is split **evenly among only those people**.
  - _Example:_ 4 people (A, B, C, D). "Nasi Goreng 50.000" is assigned to A and B. A pays 25.000 and B pays 25.000. C and D pay nothing for that item.
- FR-11: An "Everyone" shortcut assigns an item to all people.
- FR-12: Unassigned items are clearly flagged. You can't share the bill while any item is unassigned.

### 5.5 Tax, service charge & discounts

- FR-13: Any number of charges and discounts, each as a % or a fixed amount.
- FR-14: Calculation order: subtotal → discounts → service charge → tax. By default, tax is calculated on subtotal + service; a toggle allows tax on subtotal only.
- FR-15: Charges and discounts are distributed **in proportion to each person's item subtotal**. A fixed discount can optionally be split equally instead.
- FR-16: Optional "receipt total" field. If the app's total doesn't match it, the difference is shown so the owner can fix it.

### 5.6 Payers & settlement

- FR-17: Record who paid and how much. There can be several payers. The default is one payer, the first person on the bill, who paid the full total.
- FR-18: Paid amounts must add up to the bill total, or a warning is shown.
- FR-19: For each person, balance = paid − owed.
- FR-20: The app produces a settlement list with as few transfers as possible, e.g. "C → A: 40.425".

### 5.7 Bill image

- FR-21: The owner can generate **one image for the whole group** as a PNG, sized for phones (portrait, about 1080 px wide).
- FR-22: The image contains:
  - Title, place, date, currency
  - **Per person:** their items (shared items marked with a portion, e.g. "Nasi Goreng ½"), item subtotal, share of tax/service/discount, and **total owed** in large text
  - Bill totals: subtotal, discount, service, tax, grand total
  - **Settlement:** who pays whom and how much
  - Footer: the view link as short text (no QR code in v1)
- FR-23: No payment details (bank accounts, e-wallet numbers) appear on the image or the view page.
- FR-24: A preview is shown before sharing.
- FR-25: Long bills still produce a readable image: a taller image, never tiny text.

### 5.8 View link

- FR-26: When the owner shares, the bill is published and gets a short, unguessable read-only link (e.g. `https://<domain>/b/k3x9Qm2p`).
- FR-27: The view page shows the same information as the image, with the same mobile-first layout. Each person's section can be expanded to see the detailed breakdown.
- FR-28: The view page has no editing controls. It needs no login and uses no tracking.
- FR-29: If the owner edits the bill after sharing, they can **update** the published bill. The link stays the same and shows a "Last updated" time. The image has to be regenerated and shared again.
- FR-30: The owner can unpublish a bill, after which the link shows "This bill is no longer available".
- FR-31: Published bills expire **90 days after the last publish or update** and are then deleted from the server. Every update resets the 90-day timer.
  - _Why 90 days:_ most bills are settled within days, but trips and group events often take weeks. 90 days covers that, while still deleting old personal data instead of keeping it forever.
- FR-31a: The view page shows the expiry date ("Available until 18 Feb 2027"). In the app, the owner sees a "Link expires soon" note in the last 7 days and can extend it with one tap (which counts as an update).
- FR-31b: After expiry or unpublishing, the link shows "This bill is no longer available". The owner's local copy is not affected and can be published again as a new link.

### 5.9 Sharing

- FR-32: **Share to WhatsApp** opens the phone's share sheet (Web Share API) with the image attached and a short message that includes the view link, e.g. "Bill: Dinner at Warung X. Details: <link>".
- FR-33: **Fallbacks:** if sharing files isn't supported, offer "Save image" and "Copy link". A `wa.me` text share with the link is the last resort.
- FR-34: **Copy as text:** a plain-text summary formatted for WhatsApp (using `*bold*`), including the link.

### 5.10 Saving & history

- FR-35: The current bill is saved on the device automatically, so a refresh or closing the tab loses nothing.
- FR-36: The home screen lists recent bills on this device (open, duplicate, delete), with a "Shared" badge on published ones.
- FR-37: The editable bill lives only on the owner's device. The server stores only the published read-only copy.
- FR-38: The owner's right to update or unpublish a bill is proven by a secret token stored on their device when the bill is first published. If the device data is lost, the owner can no longer update that link (it expires as normal).

### 5.11 Rounding

- FR-39: All math uses integer minor units (never floating point) and rounds to the currency's smallest unit.
- FR-40: Rounding remainders are distributed so per-person totals add up **exactly** to the grand total. Leftover units go to the people with the largest fractional parts.

## 6. Non-Functional Requirements

### 6.1 Mobile-first UX

- NFR-1: Designed for screens 360–430 px wide first. On desktop the app is a centered single column.
- NFR-2: Tap targets at least 44×44 px. The main action is a sticky button at the bottom of the screen.
- NFR-3: Price inputs open the numeric keypad (`inputmode="decimal"`).
- NFR-4: Supports recent iOS Safari and Android Chrome. Installable as a PWA. Once loaded, editing needs no connection (all data is local); publishing the link needs a connection. Opening the app fully offline (service-worker caching) is v1.1.
- NFR-5: Light and dark mode follow the system by default; the owner can pick Light, Dark or System and one of 8 accent colors, saved on the device. The generated image always uses a light theme, so it reads well in chat.
- NFR-6: The view page loads fast in WhatsApp's in-app browser and shows a link preview (title and total) using Open Graph tags.

### 6.2 Performance

- NFR-7: First load under 2.5 s on a mid-range phone over 4G. The view page loads under 1.5 s.
- NFR-8: Recalculation feels instant. The image is generated in under 2 s for up to 30 people and 100 items.

### 6.3 Quality

- NFR-9: All split math lives in one pure, unit-tested module, shared by the editor, the image, and the view page. Tests cover shared items, proportional charges and discounts, rounding, multiple payers, and settlement.

### 6.4 Privacy & security

- NFR-10: The server stores only what's needed to show a published bill: names, items, and amounts.
- NFR-11: Link IDs are random and long enough that they can't be guessed. The view page is excluded from search engines (`noindex`).
- NFR-12: Publishing is rate-limited. No tracking cookies.

### 6.5 Language & accessibility

- NFR-13: The UI is in English only. Text is kept in one file so other languages can be added later.
- NFR-14: WCAG 2.1 AA contrast and screen-reader labels.

## 7. Screens (mobile)

1. **Home**: "New bill" button and recent bills.
2. **Setup**: title, currency, people (saved friend chips and a name input).
3. **Items**: list with an add button; tap an item to assign people; unassigned items flagged.
4. **Extras & who paid**: tax, service, discounts, receipt-total check, and who paid how much.
5. **Summary**: per-person cards and the settlement list.
6. **Share**: image preview, with Share / Save image / Copy link / Copy text buttons.
7. **Friends**: manage saved names.
8. **Theme**: accent color and Light / Dark / System.
9. **View page (public)**: the read-only bill friends open from the link.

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

## 9. Suggested Tech Stack

- **App:** Next.js + React + TypeScript + Tailwind CSS, built as a PWA. The editor runs fully in the browser.
- **Local storage:** IndexedDB / localStorage for bills and saved friends.
- **Published bills:** a small database or key-value store (e.g. Supabase Postgres, Vercel KV, or Cloudflare KV) holding read-only snapshots with an expiry time.
- **API:** three endpoints: publish, update, unpublish (the last two need the owner's secret token).
- **Image generation:** render a hidden "bill card" component to PNG (e.g. `html-to-image`), then share it with `navigator.share({ files })`.
- **Hosting:** Vercel or Cloudflare Pages, with a scheduled job that deletes expired bills.

## 10. Decisions Log

| #   | Decision                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Only the owner edits. Friends get the image and a read-only link.                                                                                            |
| 2   | Shared items are split evenly among the people assigned.                                                                                                     |
| 3   | No payment details on the image or the view page.                                                                                                            |
| 4   | One image for the whole group (no per-person images in v1).                                                                                                  |
| 5   | UI language is English only.                                                                                                                                 |
| 6   | Receipt scan is moved to v1.1.                                                                                                                               |
| 7   | Saved friends are in the MVP.                                                                                                                                |
| 8   | View links expire 90 days after the last update, and the owner can extend them.                                                                              |
| 9   | The image shows the link as text only, no QR code.                                                                                                           |
| 10  | MVP is local-first (editing works without a connection once loaded); full service-worker offline is v1.1.                                                    |
| 11  | Service charge and "tax on subtotal only" both use the subtotal after discounts.                                                                             |
| 12  | Person names are trimmed and unique case-insensitively.                                                                                                      |
| 13  | An equally split fixed discount covers only people with items, capped at each person's item subtotal; any excess is spread proportionally across the others. |
| 14  | Hosting on Vercel; published bills in Upstash Redis with a 90-day TTL (no cleanup cron).                                                                     |
| 15  | Link slugs are 10 random base62 characters; the owner token is 32 random bytes, stored only as a SHA-256 hash.                                               |
| 16  | UI follows design Version 2 (Bento): bold display type, rounded cards, one accent color.                                                                     |
| 17  | In-app theme picker (8 accents; Light / Dark / System), defaulting to System.                                                                                |
| 18  | No owner name or profile. The default payer is the first person on the bill.                                                                                 |
| 19  | Charges and payer share one screen, so the owner flow has 5 steps.                                                                                           |

## 11. Release Plan

- **MVP:** setup, saved friends, manual items, assignment with shared items, tax/service/discount, payers and settlement, group image, view link, WhatsApp share, local history.
- **v1.1:** receipt scan (OCR) with a review screen, PWA offline support.
- **v1.2:** custom portions for shared items, more languages.
