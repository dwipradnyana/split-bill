"use client";

import { useEffect, useState } from "react";
import {
  findFriend,
  nameKey,
  recordFriend,
  setPersonPayTo,
  type Friend,
  type Look,
  type PaymentMethod,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { listFriends } from "@/lib/storage/db";
import { saveFriend } from "@/lib/storage/pending";
import { useBill } from "./BillProvider";

/** The friends saved on this phone, kept in step with the open bill. */
export function useFriends() {
  const { update } = useBill();
  const [friends, setFriends] = useState<Friend[]>([]);

  useEffect(() => {
    listFriends().then(setFriends, () => setFriends([]));
  }, []);

  async function store(friend: Friend) {
    setFriends((fs) => [...fs.filter((f) => f.id !== friend.id), friend]);
    await saveFriend(friend).catch(() => undefined);
  }

  return {
    friends,
    /** Saves a name and its look for quick reuse (FR-4, FR-3b). */
    remember(name: string, look: Look) {
      const friend = recordFriend(friends, name, Date.now(), newId, look);
      if (friend) void store(friend);
    },
    /**
     * Saves where to pay someone on the bill and on the saved friend, so the
     * next bill has it too (FR-52).
     */
    savePayTo(personId: string, name: string, methods: PaymentMethod[]) {
      update((b) => setPersonPayTo(b, personId, methods));
      const friend = findFriend(friends, nameKey(name));
      if (!friend) return;
      const saved: Friend = { ...friend, payTo: methods };
      if (methods.length === 0) delete saved.payTo;
      void store(saved);
    },
  };
}
