import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BillView } from "@/components/view/BillView";
import { en } from "@/i18n/en";
import { fill, people } from "@/i18n/fill";
import { displayTitle } from "@/lib/bill";
import { calculateBill } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { snapshotToBill } from "@/lib/publish/snapshot";
import { loadBill } from "./load";

const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
);

/** Link preview (NFR-6): title and total. Never indexed by search engines (NFR-11). */
export async function generateMetadata({
  params,
}: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const published = await loadBill(slug);
  const robots = { index: false, follow: false };
  if (!published) {
    return { title: en.view.unavailableTitle, robots };
  }
  const bill = snapshotToBill(published.snapshot, slug);
  const total = `${bill.currency} ${formatAmount(calculateBill(bill).total, bill.currency, "en-US")}`;
  const title = displayTitle(bill);
  const description = fill(en.view.ogDescription, {
    amount: total,
    n: people(bill.people.length),
  });
  return {
    metadataBase: siteUrl,
    title,
    description,
    robots,
    openGraph: { title, description, type: "website" },
  };
}

export default function Page({ params }: PageProps<"/b/[slug]">) {
  return (
    <Suspense fallback={<p className="text-muted p-6">{en.common.loading}</p>}>
      <Bill params={params} />
    </Suspense>
  );
}

async function Bill({ params }: Pick<PageProps<"/b/[slug]">, "params">) {
  const { slug } = await params;
  const published = await loadBill(slug);
  if (!published) notFound();
  return (
    <BillView
      slug={slug}
      snapshot={published.snapshot}
      updatedAt={published.updatedAt}
      expiresAt={published.expiresAt}
    />
  );
}
