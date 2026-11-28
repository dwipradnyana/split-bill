import type { Metadata } from "next";
import { StartScreen } from "@/components/start/StartScreen";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: `${en.start.pill} · ${en.app.name}`,
};

/** Start a new bill: scan the receipt (v1.1) or type it in (FR-41). */
export default function NewBill() {
  return <StartScreen />;
}
