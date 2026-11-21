import { ComingSoon } from "@/components/bill/ComingSoon";
import { en } from "@/i18n/en";

// Placeholder until Phase 2b.
export default function Page() {
  return <ComingSoon step={3} title={en.steps.extras} backHref="/bill/items" />;
}
