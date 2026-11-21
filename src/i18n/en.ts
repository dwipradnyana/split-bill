/**
 * All user-facing UI text lives here (NFR-13).
 * To add a language later, create a sibling file with the same shape.
 * Placeholders like {name} are filled with `fill()` from ./fill.
 */
export const en = {
  app: {
    name: "Split Bill",
    tagline: "Split the bill, share it in a chat.",
  },
  common: {
    back: "Back",
    backHome: "Back to home",
    cancel: "Cancel",
    save: "Save",
    remove: "Remove",
    delete: "Delete",
    done: "Done",
    close: "Close",
    loading: "Loading…",
    personOne: "1 person",
    personOther: "{n} people",
    step: "Step {n} of {total}",
  },
  errors: {
    nameEmpty: "Type a name first.",
    nameTaken: "{name} is already on this bill.",
    friendTaken: "You already have a friend called {name}.",
    storage:
      "Couldn't save on this phone. Check that storage isn't full or blocked.",
  },
  home: {
    title: "Split it.",
    newBill: "New bill",
    newBillHint: "Receipt to WhatsApp in about 2 minutes",
    noSignUp: "No sign-up",
    savedFriends: "Saved friends",
    yourColor: "Your color",
    changeTheme: "Change theme color",
    recentBills: "Recent",
    onThisPhone: "On this phone",
    noBills: "No bills yet. Start one and it will show up here.",
    draftBadge: "Draft",
    sharedBadge: "Shared",
    billActions: "Actions for {title}",
    open: "Open",
    duplicate: "Duplicate",
    deleteBill: "Delete bill",
    deleteConfirm: "Delete “{title}”? This can't be undone.",
  },
  setup: {
    titleLabel: "What's the bill?",
    date: "Date",
    currency: "Currency",
    whoIsIn: "Who's in?",
    addName: "Add a name",
    addPerson: "Add person",
    quickAdd: "Quick add",
    quickAddName: "Add {name}",
    noPeople: "Add everyone who's splitting this bill.",
    next: "Next: items",
    needPeople: "Add at least one person to continue",
    editPerson: "Edit {name}",
    personName: "Name",
    removePerson: "Remove from bill",
    removeConfirm: "Remove {name} from this bill?",
    removeConfirmItems: "Remove {name}? They'll be taken off {n} item(s).",
  },
  currency: {
    title: "Currency",
    search: "Search currencies",
    noMatch: "No currency matches “{q}”.",
  },
  friends: {
    title: "Saved friends",
    intro:
      "Names you add to bills are saved on this phone so you can add them with one tap.",
    empty:
      "No saved friends yet. They appear here after you add people to a bill.",
    used: "Added {n}×",
    edit: "Edit {name}",
    rename: "Name",
    renameNote: "Renaming doesn't change past bills.",
    deleteConfirm: "Delete {name} from saved friends?",
  },
  theme: {
    title: "Make it yours",
    savedOnPhone: "Saved on this phone",
    preview: "Preview",
    previewOwes: "Citra owes",
    accent: "Accent color",
    appearance: "Appearance",
    system: "System",
    light: "Light",
    dark: "Dark",
  },
  editor: {
    noBill: "That bill isn't on this phone anymore.",
    goHome: "Go to home",
    comingSoon: "This step is coming in the next update.",
  },
  steps: {
    items: "Items",
    extras: "Extras & who paid",
    summary: "Summary",
  },
} as const;

export type Messages = typeof en;
