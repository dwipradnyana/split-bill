# Sharper share image, assign on add: short design

Date: 2026-12-01. Status: approved by the owner on 2026-12-01.

## 1. Sharper share image

**Why:** the owner finds the shared image blurry.

**Today:** `ShareScreen.tsx` renders the card with `html-to-image` at `pixelRatio: 1` and a width of 1080 px (`CARD_WIDTH`). Tall cards also get downscaled hard by WhatsApp's standard quality.

**Approaches:**

- **Raise the pixel ratio, with a cap (picked).** A one-line change in the capture step, and it keeps the layout at 1080 CSS px.
- Make the card itself bigger (more CSS px). This needs a rework of the layout for no extra sharpness.
- Split long bills into several images. This is a different feature and is not needed yet.

**Design:**

- Use `pixelRatio = min(2, sqrt(MAX_PIXELS / (width × height)))`, with `MAX_PIXELS` at about 16 million. Above that limit, iOS Safari's canvas fails and the image comes out empty.
- Put this in a small pure helper with unit tests.
- FR-21 now says "about 1080 px wide at 1×, rendered at up to 2×".
- Not in scope: JPEG output, and splitting images.

## 2. Assign people when adding an item

**Why:** in the manual flow, the owner wants to choose who an item is for in the same step as adding it. Today that takes a second tap on the item card.

**Meaning:** "who pays" here means the item's `assignedTo` (who had it). It is not the payer from step 3.

**Approaches:**

- **Person chips in the Add/Edit item sheet (picked).** These are the same chips and "Everyone" toggle as on the item card.
- Ask for the assignment in a second step after saving. That adds a tap, which is the problem being fixed.

**Design:**

- `ItemSheet` shows a row of person chips (with their animal) and an "Everyone" chip, below price and quantity. They use the same look and behavior as `ItemCard`.
- The sheet starts empty for a new item, and with the current assignment for an edit.
- The assignment is optional. An empty selection keeps today's "unassigned" state and the Next-step block.
- `addItem` accepts an optional `assignedTo` (default `[]`). The edit save path also updates `assignedTo`.
- The sheet's chips are 44 px tall (CLAUDE.md tap targets), and their labels go in `en.ts`.
- If the bill has no people, there is no chip row.
