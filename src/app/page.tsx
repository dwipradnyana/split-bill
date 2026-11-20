import { Button } from "@/components/Button";
import { StickyActionBar } from "@/components/StickyActionBar";
import { en } from "@/i18n/en";

/** Home screen (screen 1). Bill list and "New bill" get wired up in Phase 2. */
export default function Home() {
  return (
    <>
      <header className="px-4 pt-8 pb-4">
        <h1 className="text-2xl font-bold">{en.app.name}</h1>
        <p className="text-muted mt-1">{en.app.tagline}</p>
      </header>

      <main className="flex-1 px-4">
        <h2 className="text-muted mb-2 text-sm font-semibold tracking-wide uppercase">
          {en.home.recentBills}
        </h2>
        <p className="border-border bg-surface text-muted rounded-xl border p-4">
          {en.home.noBills}
        </p>
      </main>

      <StickyActionBar>
        <Button type="button">{en.home.newBill}</Button>
      </StickyActionBar>
    </>
  );
}
