import type { Metadata } from "next";
import { ThemeScreen } from "@/components/theme/ThemeScreen";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: `${en.theme.title} · ${en.app.name}`,
};

export default function ThemePage() {
  return <ThemeScreen />;
}
