import type { NextConfig } from "next";

// Pin the project root so a stray lockfile in a parent folder isn't picked up.
const root = __dirname;

// Changes with every deploy, so phones install the new service worker.
const swVersion =
  process.env.VERCEL_DEPLOYMENT_ID ??
  process.env.VERCEL_GIT_COMMIT_SHA ??
  `local-${Date.now().toString(36)}`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: {
    SW_VERSION: swVersion,
    // Visits are counted on the live site only, not in previews or tests.
    COUNT_VISITS: process.env.VERCEL_ENV === "production" ? "1" : "",
  },
  partialPrefetching: true,
  outputFileTracingRoot: root,
  // Dev only: lets a phone on the home Wi-Fi or a Cloudflare quick tunnel
  // load the dev server (e.g. to test sharing over HTTPS).
  allowedDevOrigins: ["192.168.1.4", "*.trycloudflare.com"],
  // The old "How do you want to start?" screen is part of Home now.
  async redirects() {
    return [{ source: "/new", destination: "/", permanent: false }];
  },
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "microphone=(), geolocation=(), payment=()",
      },
    ];
    return [
      { source: "/:path*", headers: common },
      // The service worker must always be fetched fresh (Next PWA guide).
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      // A bill link is a secret: don't leak it to sites the page links to.
      {
        source: "/b/:slug",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  turbopack: {
    root,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
