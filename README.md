# Split Bill

A mobile-first web app for splitting a bill: one person enters the items, assigns them to friends, and shares a bill image plus a read-only link in WhatsApp. No sign-up, no payments in the app.

## Docs

- [Requirements](docs/REQUIREMENTS.md): full product requirements (v1.0)
- [Development phases](docs/DEVELOPMENT_PHASES.md): the build plan, phase by phase, and decisions
- [Launch checklist and security review](docs/LAUNCH.md): what is left to go live

## Status

- [x] **Phase 0: Foundation**
- [x] **Phase 1: Calculation engine**
- [x] **Phase 2: Bill editor (local)** (2a: home, setup, friends, theme · 2b: items, extras & who paid, summary)
- [ ] Phase 3: Bill image & sharing ← built; still needs the real-phone check (iPhone Safari, Android Chrome → WhatsApp)
- [ ] Phase 4: Publishing & view link ← built and tested with an in-memory store; still needs a real Upstash database and a phone check
- [ ] Phase 5: Hardening & MVP launch ← code side done (accessibility, performance budgets, installable app, security headers); launch steps in [docs/LAUNCH.md](docs/LAUNCH.md)
- [ ] Phase 6: v1.1 ← receipt scan (Gemini) and offline support built; needs a real-phone check

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Vitest · Playwright · IndexedDB (local bills) · Upstash Redis (published bills, Phase 4) · Vercel

## Getting started

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # Upstash keys: only needed to store links for real
npm run dev                  # http://localhost:3000
```

## Publishing (view links)

Published bills are stored in Upstash Redis with a 90-day TTL. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (see `.env.example`).

Without them, `npm run dev` keeps published bills in memory (lost on restart), which is fine for trying it out. A production build without Upstash has no store, so "Create view link" says sharing isn't set up. The browser tests set `ALLOW_MEMORY_STORE=1` to run against the in-memory store.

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
  app/          routes (App Router)
  components/   screens and shared UI (ui/, bill/, home/, theme/)
  i18n/en.ts    all UI text
  lib/calc/     split engine: calculateBill, allocation, settlement
  lib/money/    currencies, parse/format amounts (integer minor units)
  lib/bill/     saved-bill model, people, saved friends
  lib/storage/  IndexedDB on the device
  lib/publish/  view links: snapshot checks, tokens, Upstash/in-memory store, API handlers
  lib/scan/     receipt scan: Gemini reader, reply checks, review logic, photo shrinking
  app/api/bills/  publish, update, unpublish endpoints
  app/api/scan/   receipt scan endpoint
  app/b/[slug]/   public read-only bill page
e2e/            Playwright tests
docs/           requirements and plan
```
