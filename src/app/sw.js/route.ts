import { workerSource } from "@/lib/offline/worker";

/**
 * The service worker (NFR-4). The version changes with every deploy, so the
 * browser installs the new worker, which stores the new build's files.
 * Cache headers are set in next.config.ts.
 */
export function GET() {
  return new Response(workerSource(process.env.SW_VERSION ?? "dev"), {
    headers: { "Content-Type": "application/javascript; charset=utf-8" },
  });
}
