# Split Bill

**Scan the receipt, tap who had what, and send everyone their share.** A mobile-first web app for splitting a bill with friends. No sign-up, and no payments in the app.

**Try it:** https://split-bill-blue.vercel.app

|                                              Start a bill                                              |                                               Who had what                                                |                                                    Who pays whom                                                    |                                                  What friends see                                                   |
| :----------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/home.png" width="200" alt="Home screen with Scan receipt and Type it in" /> | <img src="docs/screenshots/items.png" width="200" alt="Items screen: tap the people who had each item" /> | <img src="docs/screenshots/summary.png" width="200" alt="Summary screen: who pays whom, and each person's share" /> | <img src="docs/screenshots/bill-page.png" width="200" alt="Read-only bill page: tap your name to see your share" /> |

## How it works

![User flow: scan or type a bill, then Setup, Items, Extras, Summary and Share](docs/diagrams/user-flow.svg)

One person makes the bill. Friends only open a link or look at the image, so they need neither the app nor an account.

## Features

- **Receipt scan:** Google Gemini reads a photo of the receipt. You check the result before it becomes a bill.
- **Bill editor:** people, items, discounts, service and tax, who paid (one person or several), and a check against the receipt total.
- **Exact split:** every share adds up to the bill total, and settling up always takes fewer transfers than there are people.
- **Sharing:** a bill image and WhatsApp text, both without bank details.
- **Bill link:** a read-only page for the group, valid for 90 days after the last update. The maker can update it or turn it off.
- **Payment details:** bank accounts or e-wallets with Copy buttons, shown only on the bill link. The maker marks who has paid.
- **Offline:** after one online visit, the whole editor works without a connection.
- **Bill & friends:** Bill the toucan and 16 animals with something to wear, in light and dark.

## Architecture

![Architecture: the app on the bill maker's phone, its server code on Vercel, and the services it uses](docs/diagrams/architecture.svg)

Bills stay on the maker's phone. One reaches the server only when its maker creates a link.

For interactive versions of both diagrams, see [Architecture and flow](docs/ARCHITECTURE.md).

## Docs

- [Architecture and flow](docs/ARCHITECTURE.md): the two diagrams above, with interactive versions
- [Requirements](docs/REQUIREMENTS.md): what the app does and why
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
- [x] **Anonymous usage counts:** visits and daily totals, never on bill pages
- [ ] **Still open:**
  - a real-phone check: iPhone Safari, Android Chrome, Copy in WhatsApp's in-app browser, very long share images
  - an optional custom domain
  - later ideas: custom portions for shared items, more languages

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Vitest · Playwright · IndexedDB (bills on the phone) · Upstash Redis (published bills, rate limits, daily totals) · Google Gemini (receipt scan) · Vercel (hosting, Web Analytics)

## Getting started

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # Upstash keys: only needed to store links for real
npm run dev                  # http://localhost:3000
```

## Publishing (bill links)

Published bills are stored in Upstash Redis with a 90-day TTL. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (see `.env.example`).

Without them, `npm run dev` keeps published bills in memory (lost on restart), which is fine for trying it out. A production build without Upstash has no store, so "Create bill link" says sharing isn't set up. The browser tests set `ALLOW_MEMORY_STORE=1` to run against the in-memory store.

## Receipt scan

Scanning sends the photo to `POST /api/scan`, which asks Google Gemini to read it. Set `GEMINI_API_KEY` (from Google AI Studio) in `.env.local` and in Vercel; optionally `GEMINI_MODEL` (default `gemini-flash-lite-latest`) and `SCAN_DAILY_LIMIT` (default 200 scans a day for the whole app). Keep the key server-only: never prefix it with `NEXT_PUBLIC_`.

Without a key, scanning answers "Scanning isn't working right now" and typing the bill in still works. The browser tests fake `/api/scan`, so they need no key.

## Usage counts

The live site counts how much it is used, not who uses it. Previews, local runs and tests count nothing.

- **Visits:** Vercel Web Analytics, turned on in the project's Analytics tab. It is never loaded on a bill page (`/b/...`).
- **Daily totals:** bills started, receipts read and links created, as one number per day in Upstash under `usage:YYYY-MM`. No names, amounts or IP addresses are stored with them.

## Offline

After one online visit, a service worker (production builds only) lets the app open and the whole editor work with no connection: bills live in IndexedDB on the phone. Creating a bill link and scanning a receipt need a connection and say so. A new deploy is picked up the next time the app is opened online. The browser tests block service workers except in `e2e/offline.spec.ts`, so `page.route` fakes keep working.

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
    b/[slug]/       public read-only bill page (bill link)
    api/bills/      publish, update, unpublish endpoints
    api/scan/       receipt scan endpoint
    api/bill-started/  adds one to the daily total
    sw.js/          service worker script
  components/       screens and shared UI
                    (bill/, home/, friends/, scan/, share/, view/, mascot/, pwa/, usage/, ui/)
  i18n/en.ts        all UI text
  lib/calc/         split engine: calculateBill, allocation, settlement
  lib/money/        currencies, parse/format amounts (integer minor units)
  lib/bill/         saved-bill model, people, friends, payment details, paid marks
  lib/storage/      IndexedDB on the device
  lib/publish/      bill links: snapshot checks, tokens, Upstash/in-memory store, API handlers, link sync
  lib/scan/         receipt scan: Gemini reader, reply checks, review logic, photo shrinking
  lib/share/        share image size, share text, copy helpers
  lib/offline/      service worker source
  lib/usage/        anonymous visit filter and daily totals
e2e/                Playwright tests
docs/               requirements, plan, launch checklist, diagrams, screenshots, design specs
```
