# Split Bill

A mobile-first web app for splitting a bill: one person enters the items, assigns them to friends, and shares a bill image plus a read-only link in WhatsApp. No sign-up, no payments in the app.

## Docs

- [Requirements](docs/REQUIREMENTS.md): full product requirements (v1.0)
- [Development phases](docs/DEVELOPMENT_PHASES.md): the build plan, phase by phase, and decisions

## Status

- [x] **Phase 0: Foundation**
- [x] **Phase 1: Calculation engine**
- [x] **Phase 2: Bill editor (local)** (2a: home, setup, friends, theme · 2b: items, extras & who paid, summary)
- [ ] Phase 3: Bill image & sharing ← built; still needs the real-phone check (iPhone Safari, Android Chrome → WhatsApp)
- [ ] Phase 4: Publishing & view link
- [ ] Phase 5: Hardening & MVP launch

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Vitest · Playwright · IndexedDB (local bills) · Upstash Redis (published bills, Phase 4) · Vercel

## Getting started

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # only needed from Phase 4
npm run dev                  # http://localhost:3000
```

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
e2e/            Playwright tests
docs/           requirements and plan
```
