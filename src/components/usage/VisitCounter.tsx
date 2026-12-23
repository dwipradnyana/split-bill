"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cleanVisit, isPrivatePath } from "@/lib/usage/visits";

function Counter() {
  // On a bill link the script isn't even loaded.
  return isPrivatePath(usePathname()) ? null : (
    <Analytics beforeSend={cleanVisit} />
  );
}

/** Anonymous visit counts with Vercel Web Analytics, on the live site only (NFR-12c). */
export function VisitCounter() {
  if (process.env.COUNT_VISITS !== "1") return null;
  return (
    <Suspense fallback={null}>
      <Counter />
    </Suspense>
  );
}
