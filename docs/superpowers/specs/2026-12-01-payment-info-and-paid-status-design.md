# Payment info and paid status: design

Date: 2026-12-01. Status: draft, waiting for the owner's approval.

## Why

Once friends open the view link and see "C → A: 40.425", the next question in the group chat is "transfer to which account?". After that, whoever fronted the money has to keep track of who has already paid. A friend of the owner suggested both. The app still does not move money (section 1 of REQUIREMENTS stays true). It only says **where** to pay and **who has paid**.

## Goals

1. Each person who receives money in the settlement can have payment details (bank or e-wallet, number, account name). These show on the **view page** with a **Copy** button for the number.
2. The bill owner can mark each settlement transfer as **paid**. Friends see this on the view page.
3. Payment details are typed once per friend and reused, because the person who fronts the money changes from bill to bill.

## Non-goals

- Uploading proof of transfer.
- Friends marking themselves as paid ("I've transferred"). This may come later.
- QRIS (as an image or with the amount filled in). This may come later.
- Accounts, logins, or any payment processing.

## Anti-goals (a failure even if it works)

- Payment details on the **share image**. The image gets forwarded beyond the group.
- Payment details for people who receive nothing, sent to the server.
- A "paid" mark that stays on after the amount it was for has changed.
- Friends being able to change anything on the view page (FR-28 stays).

## Approaches considered

- **A. Saved on the friend, filled into the bill (picked).** Details are stored with the friend on the device and copied into the bill when that person is on it. They can be edited per bill. Only the details of people who receive money in the settlement are published. This fits because the person who pays changes between bills.
- B. Typed per bill only. Simplest, but the same number has to be retyped on every bill.
- C. One free-text note on the bill. Quickest to build, but it is not linked to the settlement, it gets confusing with several payers, and there is no clean number to copy.

The paid status has one sensible shape: a mark per settlement transfer, stored in the bill and sent through the existing owner-token update (`PUT /api/bills/[slug]`). No new endpoint or login is needed.

## Design

### Data

- `PaymentMethod = { provider: string; number: string; holder?: string }`. Examples: `{ provider: "BCA", number: "1234567890", holder: "Ayu P" }`, `{ provider: "GoPay", number: "081234567890" }`.
- **Friend** (IndexedDB `friends`): new optional `payTo?: PaymentMethod[]`, at most 3.
- **Bill on the device** (`StoredBill`): per person `payTo?: PaymentMethod[]`, at most 3. The calc engine ignores it, like `animal`.
- **Bill on the device**: `paid?: PaidMark[]`, where `PaidMark = { from: personId; to: personId; amount: Minor }`.
- **Snapshot** (server):
  - `payTo?: { personId: string; methods: PaymentMethod[] }[]`, only for people who are a `to` in the current settlement.
  - `paid?: PaidMark[]`, only marks that match a current transfer exactly (same from, to and amount).
  - `parseSnapshot` validates both: known person ids, at most 3 methods each, provider ≤ 30 characters, number ≤ 34 characters made of digits, spaces, `-` and `+`, holder ≤ 100 characters (`LIMITS.text`).
- Old snapshots without these fields still load. Both fields are optional.

### Paid marks follow the amounts

A mark counts only while a settlement transfer with the same `from`, `to` and `amount` exists. If an edit changes the settlement, the mismatched marks are dropped when the bill is saved, and the transfer shows as unpaid again. This is a pure function in `src/lib/calc/` (or next to it), unit tested.

### Where the owner enters payment details

- **Step 3, "Who paid":** under each payer there is a small "Payment details" area. If the friend has saved details, they are filled in already. The owner can add, edit or remove up to 3 methods. Editing here also updates the saved friend, so the next bill gets the new details.
- **Friends page:** each friend can be opened to edit their saved payment details.

### Where the owner marks paid

- **Summary (step 4) settlement list:** each transfer row gets a 44 px "Paid" toggle.
- If the bill is published, toggling saves the bill and **sends the update straight away** (the same `updateOnServer` call PublishPanel uses). If that fails (for example offline), the row keeps the local mark, a short notice appears, and the existing "changed, update the link" path in PublishPanel picks it up. Note that this sends the whole current bill, so any other unpublished edits go out too.
- Each update restarts the 90-day timer, like any update (FR-31).

### View page (friends)

```
Who pays whom                      2 of 3 paid
┌───────────────────────────────────────────┐
│ 🐼 Budi → 🦊 Ayu      IDR 40.425  ✓ Paid   │  (dimmed)
│ 🐢 Cici → 🦊 Ayu      IDR 25.000  [Copy]   │
└───────────────────────────────────────────┘

Pay Ayu
┌───────────────────────────────────────────┐
│ BCA  1234 5678 90          [Copy]          │
│ a.n. Ayu P                                 │
│ GoPay  0812 3456 7890      [Copy]          │
└───────────────────────────────────────────┘
```

- The settlement list shows a "Paid" badge on paid transfers, plus an "X of Y paid" count.
- The **Copy** button next to each number copies the number without spaces, then shows "Copied" for a moment. If the clipboard API is not available, the number is selected so it can be copied by hand.
- Unpaid transfer rows also get a Copy button for the amount (my call: it saves retyping the amount in the bank app).
- The "Pay <name>" block appears only for receivers who have details.
- While the settlement is held back ("not final yet"), payment details still show, but there are no paid marks or count.

### Share image

There are no changes. No payment details or paid status appear on the image.

### Requirements doc

- FR-23 is revised to say: payment details may appear on the **view page** only, when the owner has added them for a person who receives money. They never appear on the image.
- New FRs (FR-52 onward) cover saved payment details, per-bill details, paid marks, marks dropping when amounts change, and the view page display with Copy.
- NFR-10 / the `types.ts` comment ("no payment details") is updated to match.

## Calls I made (check these)

- At most 3 payment methods per person.
- Payment details are free text (provider name typed in), not a fixed bank list.
- Editing details in a bill updates the saved friend.
- Toggling "Paid" sends the update automatically when the bill is published.
- A Copy button also goes on the amount of each unpaid transfer.
- UI text is in English, in `src/i18n/en.ts`, like the rest of the app (NFR-13).

## Left to the builder

- Exact component split and styling, following the V3 design (per-screen colors, animal avatars).
- Where the drop-stale-marks function lives and how it hooks into bill saving.
- IndexedDB: the new fields are optional, so `DB_VERSION` does not need a bump.
- Branch: start from the current `fix/ux-drafts-home-preview` work or from `main`, whichever has been merged by then.
