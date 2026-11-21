import { ComingSoon } from "@/components/bill/ComingSoon";
import { en } from "@/i18n/en";

// Placeholder until Phase 2b.
export default function Page() {
  return <ComingSoon step={2} title={en.steps.items} backHref="/bill/setup" />;
}
