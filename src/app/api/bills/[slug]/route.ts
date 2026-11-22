import { handleUnpublish, handleUpdate } from "@/lib/publish/api";
import { getLimiter } from "@/lib/publish/ratelimit";
import { getStore } from "@/lib/publish/store";

/** Update a published bill; needs the owner token (FR-29, FR-38). */
export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/bills/[slug]">,
) {
  const { slug } = await ctx.params;
  return handleUpdate(
    request,
    slug,
    getStore(),
    getLimiter("update", 60, 3600),
  );
}

/** Unpublish; needs the owner token (FR-30). */
export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/bills/[slug]">,
) {
  const { slug } = await ctx.params;
  return handleUnpublish(
    request,
    slug,
    getStore(),
    getLimiter("update", 60, 3600),
  );
}
