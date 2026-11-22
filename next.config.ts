import type { NextConfig } from "next";

// Pin the project root so a stray lockfile in a parent folder isn't picked up.
const root = __dirname;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: root,
  // Dev only: lets a phone on the home Wi-Fi or a Cloudflare quick tunnel
  // load the dev server (e.g. to test sharing over HTTPS).
  allowedDevOrigins: ["192.168.1.4", "*.trycloudflare.com"],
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
