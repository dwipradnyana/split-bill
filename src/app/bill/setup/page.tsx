import type { Metadata } from "next";
import { SetupScreen } from "@/components/bill/SetupScreen";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: `${en.setup.titleTop} ${en.setup.titleBottom} · ${en.app.name}`,
};

export default function SetupPage() {
  return <SetupScreen />;
}
