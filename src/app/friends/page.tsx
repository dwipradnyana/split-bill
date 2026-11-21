import type { Metadata } from "next";
import { FriendsScreen } from "@/components/friends/FriendsScreen";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: `${en.friends.title} · ${en.app.name}`,
};

export default function FriendsPage() {
  return <FriendsScreen />;
}
