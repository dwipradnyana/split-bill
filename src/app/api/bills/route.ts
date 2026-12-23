import { after } from "next/server";
import { handlePublish } from "@/lib/publish/api";
import { getLimiter } from "@/lib/publish/ratelimit";
import { getStore } from "@/lib/publish/store";
import { countUsage } from "@/lib/usage/counter";

/** Publish a new bill (FR-26). At most 10 per caller per hour (NFR-12). */
export async function POST(request: Request) {
  const res = await handlePublish(
    request,
    getStore(),
    getLimiter("publish", 10, 3600),
  );
  if (res.status === 201) after(() => countUsage("links"));
  return res;
}
