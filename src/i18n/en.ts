/**
 * All user-facing UI text lives here (NFR-13).
 * To add a language later, create a sibling file with the same shape.
 */
export const en = {
  app: {
    name: "Split Bill",
    tagline: "Split the bill, share it in a chat.",
  },
  home: {
    newBill: "New bill",
    recentBills: "Recent bills",
    noBills: "No bills yet. Start one and it will show up here.",
    sharedBadge: "Shared",
  },
} as const;

export type Messages = typeof en;
