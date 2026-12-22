# Split Bill

A mobile-first web app for splitting a bill: one person enters the items (or scans the receipt), assigns them to friends, and shares a bill image plus a read-only link in WhatsApp. No sign-up, no payments in the app.

**Live:** https://split-bill-blue.vercel.app

## Features

- **Bill editor:** people, items, discounts, service and tax, who paid (one person or several), and a receipt-total check. Saved on the phone (IndexedDB), so nothing needs an account.
- **Receipt scan:** a photo is read by Google Gemini, reviewed, then turned into a pre-filled bill.
- **Summary:** what each person owes and who pays whom, in at most one transfer fewer than the number of people.
- **Sharing:** a bill image (up to 2×, never with payment details) and WhatsApp text.
- **View link:** a read-only page for the group, valid for 90 days after the last update. The owner can update or unpublish it.
- **Payment details and paid status (v1.2):** bank accounts or e-wallets per friend, shown only on the view link and only for people who receive money, with Copy buttons. The owner marks transfers paid on the Summary, and the link follows.
- **Offline:** after one online visit, the installed app and the whole editor work without a connection.
- **Design "Bill & friends":** Bill the toucan, 16 animals with something to wear, one colour per screen, light and dark.

## Docs

- [Requirements](docs/REQUIREMENTS.md): product requirements, including the v1.1 receipt scan and the v1.2 payment details (§5.13)
- [Development phases](docs/DEVELOPMENT_PHASES.md): the build plan, phase by phase, and decisions
- [Launch checklist and security review](docs/LAUNCH.md)
- [Design specs and plans](docs/superpowers/): one spec and plan per feature

## Status

- [x] **Phase 0–2:** foundation, calculation engine, bill editor
- [x] **Phase 3–4:** bill image and sharing, publishing and view link (Upstash Redis)
- [x] **Phase 5:** hardening and MVP launch: live on Vercel
- [x] **Phase 6 (v1.1):** design V3, receipt scan, offline support
- [x] **Phase 7 (v1.2):** payment details, paid status, sharper image, assign on add
- [x] **v1.3:** redesign: new colours and sizes, more animals, starting from Home, UX fixes
- [ ] **Still open:**
  - a real-phone check: iPhone Safari, Android Chrome, Copy in WhatsApp's in-app browser, very long share images
  - an optional custom domain
  - later ideas: custom portions for shared items, more languages

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Vitest · Playwright · IndexedDB (bills on the phone) · Upstash Redis (published bills, rate limits) · Google Gemini (receipt scan) · Vercel

## Getting started

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # Upstash keys: only needed to store links for real
npm run dev                  # http://localhost:3000
```

## Publishing (view links)

Published bills are stored in Upstash Redis with a 90-day TTL. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (see `.env.example`).

Without them, `npm run dev` keeps published bills in memory (lost on restart), which is fine for trying it out. A production build without Upstash has no store, so "Create bill link" says sharing isn't set up. The browser tests set `ALLOW_MEMORY_STORE=1` to run against the in-memory store.

## Receipt scan

Scanning sends the photo to `POST /api/scan`, which asks Google Gemini to read it. Set `GEMINI_API_KEY` (from Google AI Studio) in `.env.local` and in Vercel; optionally `GEMINI_MODEL` (default `gemini-flash-lite-latest`) and `SCAN_DAILY_LIMIT` (default 200 scans a day for the whole app). Keep the key server-only: never prefix it with `NEXT_PUBLIC_`.

Without a key, scanning answers "Scanning isn't working right now" and typing the bill in still works. The browser tests fake `/api/scan`, so they need no key.

## Offline

After one online visit, a service worker (production builds only) lets the app open and the whole editor work with no connection: bills live in IndexedDB on the phone. Sharing a view link and scanning a receipt need a connection and say so. A new deploy is picked up the next time the app is opened online. The browser tests block service workers except in `e2e/offline.spec.ts`, so `page.route` fakes keep working.

## Scripts

| Command                 | What it does                                   |
| ----------------------- | ---------------------------------------------- |
| `npm run dev`           | Start the dev server                           |
| `npm run build`         | Production build                               |
| `npm run check`         | Lint + typecheck + format check + unit tests   |
| `npm test`              | Unit tests (Vitest)                            |
| `npm run test:coverage` | Unit tests with coverage                       |
| `npm run e2e`           | Browser tests on phone-sized Chrome and Safari |
| `npm run format`        | Format all files with Prettier                 |

First time running e2e: `npx playwright install chromium webkit`.

## Project layout

```
src/
  app/              routes (App Router)
    bill/           editor steps: setup, items, extras, summary, share
    b/[slug]/       public read-only bill page (view link)
    api/bills/      publish, update, unpublish endpoints
    api/scan/       receipt scan endpoint
    sw.js/          service worker script
  components/       screens and shared UI
                    (bill/, home/, start/, friends/, scan/, share/, view/, mascot/, pwa/, ui/)
  i18n/en.ts        all UI text
  lib/calc/         split engine: calculateBill, allocation, settlement
  lib/money/        currencies, parse/format amounts (integer minor units)
  lib/bill/         saved-bill model, people, friends, payment details, paid marks
  lib/storage/      IndexedDB on the device
  lib/publish/      view links: snapshot checks, tokens, Upstash/in-memory store, API handlers, link sync
  lib/scan/         receipt scan: Gemini reader, reply checks, review logic, photo shrinking
  lib/share/        share image size, share text, copy helpers
  lib/offline/      service worker source
e2e/                Playwright tests
docs/               requirements, plan, launch checklist, design specs
```
