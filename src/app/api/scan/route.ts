import { after } from "next/server";
import { getLimiter } from "@/lib/publish/ratelimit";
import { handleScan } from "@/lib/scan/api";
import { createGeminiReader } from "@/lib/scan/gemini";
import { countUsage } from "@/lib/usage/counter";

/** Gemini usually answers in a few seconds; the reader gives up after 25 s. */
export const maxDuration = 30;

const DEFAULT_MODEL = "gemini-flash-lite-latest";
const DEFAULT_DAILY_LIMIT = 200;

/**
 * Read a receipt photo (FR-43). 10 scans per caller per hour, plus an
 * app-wide daily cap so the Gemini free tier is never exceeded (NFR-12).
 */
export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  const daily = Number(process.env.SCAN_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT;
  const res = await handleScan(request, {
    reader: apiKey
      ? createGeminiReader({
          apiKey,
          model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
        })
      : null,
    perCaller: getLimiter("scan", 10, 3600),
    daily: getLimiter("scan-day", daily, 86400),
  });
  if (res.ok) after(() => countUsage("scans"));
  return res;
}
