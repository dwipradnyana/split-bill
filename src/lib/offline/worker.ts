/**
 * The service worker that lets the installed app open with no connection
 * (NFR-4, v1.1). It lives here as a string so unit tests can run the real
 * script against fake caches; `/sw.js` serves it with the build version.
 *
 * - Each deploy installs a new worker that stores the app's pages, a few
 *   files and every `/_next/static` file those pages use, then deletes the
 *   older copies. A failed download fails the install, so the old version
 *   stays whole.
 * - Pages: network first, the saved copy when offline, else /offline.
 * - Hashed static files: saved copy first (they never change).
 * - Left alone: POSTs, /api, published bills (/b, never saved: the link is
 *   a secret), Next.js data requests and other sites.
 */

/** Every screen of the app that works without a server. */
export const APP_PAGES: readonly string[] = [
  "/",
  "/new",
  "/friends",
  "/bill/setup",
  "/bill/items",
  "/bill/extras",
  "/bill/summary",
  "/bill/share",
  "/offline",
];

/** Non-hashed files the installed app needs. */
export const APP_FILES: readonly string[] = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

export function workerSource(version: string): string {
  return String.raw`"use strict";
const CACHE = "splitbill-" + ${JSON.stringify(version)};
const PAGES = ${JSON.stringify(APP_PAGES)};
const FILES = ${JSON.stringify(APP_FILES)};
// Hashed build files mentioned in a page's HTML or a stylesheet.
const STATIC = /\/_next\/static\/[^"'\s\\)]+/g;
// Chunks a script loads later (e.g. the share image library); scripts name
// them without the /_next/ prefix.
const LAZY = /["']static\/chunks\/[^"'\s\\)]+/g;

async function download(path) {
  const res = await fetch(path, { cache: "reload" });
  if (!res.ok) throw new Error("install: " + path + " " + res.status);
  return res;
}

// Saving is a bonus: a full disk must never break the answer.
function save(event, key, res) {
  const done = caches
    .open(CACHE)
    .then((cache) => cache.put(key, res))
    .catch(() => undefined);
  if (event.waitUntil) event.waitUntil(done);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const assets = new Set();
      const collect = (text) => {
        for (const url of text.match(STATIC) || []) assets.add(url);
        for (const name of text.match(LAZY) || []) {
          assets.add("/_next/" + name.slice(1));
        }
      };
      await Promise.all(
        PAGES.map(async (path) => {
          const res = await download(path);
          collect(await res.clone().text());
          await cache.put(path, res);
        }),
      );
      await Promise.all(
        FILES.map(async (path) => cache.put(path, await download(path))),
      );
      // Stylesheets and scripts point at more files, so go round until done.
      const stored = new Set();
      while (stored.size < assets.size) {
        const next = [...assets].filter((url) => !stored.has(url));
        await Promise.all(
          next.map(async (url) => {
            stored.add(url);
            const res = await download(url);
            if (url.endsWith(".css") || url.endsWith(".js")) {
              collect(await res.clone().text());
            }
            await cache.put(url, res);
          }),
        );
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("splitbill-") && name !== CACHE) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

// Pages are saved only at install: saving one here could slip a page from
// a newer deploy into this version's copy.
async function page(event, path) {
  try {
    return await fetch(event.request);
  } catch (error) {
    const cache = await caches.open(CACHE);
    return (
      (await cache.match(path)) ||
      (await cache.match("/offline")) ||
      Response.error()
    );
  }
}

// Build files are named by their content, so a query (the share image adds
// one to bust caches) never changes them: match without it, and only save
// query-free copies so the cache doesn't fill up with duplicates.
async function file(event) {
  const hit = await caches.match(event.request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(event.request);
  if (res.ok && !new URL(event.request.url).search) {
    save(event, event.request, res.clone());
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (request.headers.get("RSC") || request.headers.get("Next-Router-Prefetch")) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(page(event, url.pathname));
  } else if (
    url.pathname.startsWith("/_next/static/") ||
    FILES.includes(url.pathname)
  ) {
    event.respondWith(file(event));
  }
});
`;
}
