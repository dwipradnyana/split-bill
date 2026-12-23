import { getLimiter } from "@/lib/publish/ratelimit";
import { handleBillStarted } from "@/lib/usage/api";
import { countUsage } from "@/lib/usage/counter";

/** Anonymous total of bills started (NFR-12c). At most 30 per caller per hour. */
export async function POST(request: Request) {
  return handleBillStarted(
    request,
    getLimiter("bill-started", 30, 3600),
    countUsage,
  );
}
