# Launch checklist and security review

What is done in the code, and what still needs a person with the accounts.

## Done in the code (Phase 5)

| Area             | What                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accessibility    | `e2e/a11y.spec.ts` runs axe (WCAG 2.1 A and AA) on every screen, with sheets open, in light and dark. Lighthouse accessibility: 100.                                            |
| Performance      | `e2e/perf.spec.ts` fails if the largest paint passes 2.5 s (app) or 1.5 s (view page) on a 4x slower CPU and slow 4G. Lighthouse (mobile): home 95–96, view page about 90.      |
| Installable app  | `src/app/manifest.ts`, icons in `public/icons/` (192, 512, maskable, Apple touch). Standalone display. Service worker for offline use since v1.1 (`src/lib/offline/worker.ts`). |
| Error states     | Offline or rate-limited publish, storage full, share cancelled, unknown page (`not-found.tsx`) and unexpected errors (`error.tsx`) all show a message and a way out.            |
| Security headers | `nosniff`, `X-Frame-Options: DENY`, referrer policy (`no-referrer` on bill links), permissions policy. Set in `next.config.ts` and tested.                                      |
| Deleting a bill  | The delete confirmation warns when the bill has a live view link (it stays active until it expires or is unpublished).                                                          |

## Launch steps

Done (2026-11-25): live at https://split-bill-blue.vercel.app.

- [x] **Upstash Redis:** database created; `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set.
- [x] **Vercel:** repo imported, with these environment variables for Production:
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
  - `NEXT_PUBLIC_SITE_URL` = the production address, for link previews
  - `GEMINI_API_KEY` for the receipt scan (v1.1)
  - Do **not** set `ALLOW_MEMORY_STORE` in production.
- [x] **Smoke test on production:** publish, open the link, update, unpublish ("no longer available"). The first try failed on wrong Redis values; after fixing them it passed.

Still to do:

- [ ] **Real-phone pass:** iPhone Safari and Android Chrome, including sharing the image to WhatsApp, opening a link inside WhatsApp's in-app browser (and its Copy buttons), a very long bill's image, and "Add to Home Screen".
- [ ] **Usage counts:** turn on Web Analytics for the project in Vercel (Analytics tab), then redeploy. Visits show there. Daily totals of bills, scans and links are in the Upstash data browser under `usage:YYYY-MM`.
- [ ] **Custom domain** (optional): add it in Vercel, then update `NEXT_PUBLIC_SITE_URL`.
- [ ] **Error monitoring** (optional): Vercel's built-in logs cover server errors. For client errors, add a tool such as Sentry if you want alerts. It is not included.

## Security review of the API

**Reviewed and fine**

- **Owner token:** 32 random bytes, sent in an `Authorization: Bearer` header (never in a URL). Only its SHA-256 hash is stored. Compared in constant time. Missing token gives 401, wrong token 403.
- **Link ids:** 10 random base62 characters (about 59 bits), made with `crypto.randomInt`. Guessing one is not practical.
- **Input:** every field is checked against a whitelist and only known fields are copied. Limits: 50 people, 300 items, 20 charges or discounts, 100 characters per text, 100 000 bytes per request. The body is read as a stream and abandoned at the limit, even without `Content-Length`. The calc engine must accept the bill before it is stored. Payment details (v1.2): at most 3 methods per person, one entry per person, numbers only digits, spaces, "-" and "+"; paid marks and the receipt total must be whole minor units for known people.
- **Rate limits:** 10 publishes and 60 updates or unpublishes per caller per hour.
- **No store, no silent loss:** a production build without Upstash answers 503 instead of keeping bills in memory.
- **Store failures:** if Redis throws (outage, wrong credentials), the API answers `503 {"error":"storage_error"}` and logs only the error message, so the app says "not working right now" instead of failing silently. The view page shows "no longer available" in that case.
- **Cross-site scripting:** user text is rendered by React as text. The only raw HTML is the static theme script.
- **Privacy:** no cookies; anonymous usage counts only (NFR-12c), and none on bill pages; `noindex` on bill pages, bill links not sent as a referrer. Nothing from a bill is logged by the app.
- **Cache:** API responses are `no-store`; bill pages are rendered per request.

**Known gaps, accepted for the MVP**

- **No Content-Security-Policy.** The theme script and Next.js inline scripts need a nonce-based policy (via a proxy). Worth adding after launch.
- **Rate limiting trusts `X-Forwarded-For`.** On Vercel the platform sets it. Anywhere else a caller could spoof it.
- **Reading a bill link is not rate limited.** With 59-bit ids that is only a cost concern (Redis reads), not a guessing risk.
- **The owner token lives in the browser's storage** (inside the saved bill). A cross-site-scripting bug would expose it. By design (FR-38), losing the device means losing the right to change the link, which then expires by itself.
- **Anyone with a link can read the bill.** That is the product (FR-26).
