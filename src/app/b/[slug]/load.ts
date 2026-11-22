import { connection } from "next/server";
import { loadPublished } from "@/lib/publish/read";

/** Published bills change and expire, so they are always read at request time. */
export async function loadBill(slug: string) {
  await connection();
  return loadPublished(slug);
}
