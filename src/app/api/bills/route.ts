import { handlePublish } from "@/lib/publish/api";
import { getLimiter } from "@/lib/publish/ratelimit";
import { getStore } from "@/lib/publish/store";

/** Publish a new bill (FR-26). At most 10 per caller per hour (NFR-12). */
export async function POST(request: Request) {
  return handlePublish(request, getStore(), getLimiter("publish", 10, 3600));
}
