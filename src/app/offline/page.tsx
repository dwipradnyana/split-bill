import type { Metadata } from "next";
import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: en.offline.title,
  robots: { index: false },
};

/**
 * Shown by the service worker for a page that needs the network (a
 * published bill, an unknown address) while the phone is offline (NFR-4).
 */
export default function Offline() {
  return (
    <MessageScreen pose="think" title={en.offline.title} body={en.offline.body}>
      <PrimaryAction href="/">{en.offline.home}</PrimaryAction>
    </MessageScreen>
  );
}
