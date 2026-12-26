/**
 * Class names shared by buttons, links and fields, so every screen uses the
 * same few sizes: 44 px small buttons, 48 px fields and sheet buttons, 52 px
 * main buttons (NFR-2).
 */

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

/** The screen's main action (orange) and the quiet one beside it. */
export const mainButton = `font-display bg-btn-bg text-btn-fg shadow-chunk text-head flex h-14 items-center justify-center gap-2 rounded-full px-5 font-semibold whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg`;
export const secondButton = `secondary font-display bg-glass text-fg text-head flex h-14 items-center justify-center gap-2 rounded-full px-5 font-semibold whitespace-nowrap ${focus}`;

/** Round icon buttons: on the screen, and inside a card or sheet. */
export const glassIcon = `bg-glass text-fg grid size-11 shrink-0 place-items-center rounded-full ${focus}`;
export const fieldIcon = `bg-field grid size-11 shrink-0 place-items-center rounded-full ${focus}`;

/** 44 px buttons inside cards. */
const small = `text-detail flex h-11 items-center justify-center gap-1.5 rounded-full border-2 px-4 font-semibold whitespace-nowrap disabled:opacity-60 ${focus}`;
export const smallButton = `${small} secondary border-card-sub text-card-fg`;
export const smallSolid = `${small} border-card-fg bg-card-fg text-card`;
export const smallDanger = `${small} border-line text-bad-fg`;
/** "Add one more" inside a card or sheet. */
export const addButton = `${small} border-card-sub text-card-fg border-dashed`;

/** 48 px buttons at the bottom of a sheet. */
const sheet = `font-display text-body h-12 rounded-full px-3 font-semibold disabled:opacity-60 ${focus}`;
export const sheetMain = `${sheet} bg-btn-bg text-btn-fg flex-[1.6]`;
export const sheetQuiet = `${sheet} border-card-fg flex-1 border-2`;
export const sheetDanger = `${sheet} border-line text-bad-fg flex-1 border-2`;
export const sheetDelete = `${sheet} bg-bad-fg text-card flex-[1.3]`;

export const card =
  "bg-card text-card-fg shadow-card rounded-card flex flex-col";
export const labelText = "text-card-sub text-detail font-semibold";
export const detailText = "text-card-sub text-detail font-medium";
export const errorText = "text-bad-fg text-detail font-semibold empty:hidden";
export const field =
  "border-line bg-field placeholder:text-card-sub text-body h-12 w-full min-w-0 rounded-full border-2 px-4 font-medium outline-none focus:border-card-fg aria-invalid:border-bad-fg";
