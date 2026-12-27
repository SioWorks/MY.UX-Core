// WHAT WAS LEFT OPEN in the Desk: the note, with what was typed and not saved. The Desk's page
// goes when another tab is opened; what was typed never goes with it. Unsaved words are kept on
// this computer too, so they are there when the window is loaded again or MY.UX was closed.

import { type Marks, typedIn, wroteIn } from "@myux/kit";

export type Open = {
  path: string;
  /** The fingerprint the screen is based on; null for a note that is gone from disk. */
  version: string | null;
  /** The text as last read or saved. */
  saved: string;
  /** The text on screen. */
  text: string;
  disk: "same" | "changed" | "gone";
  /** What changed from outside since it was last seen: marked while it is open, and gone with it. */
  changed?: Marks | null;
};

/** The note as it stands on disk now, written by somebody else: what is new in it is marked, beside what is marked already. */
export const taken = (open: Open, version: string | null, text: string): Open => ({
  ...open,
  version,
  saved: text,
  text,
  disk: "same",
  changed: wroteIn(open.changed ?? null, open.saved, text, ""),
});

/** The note as the person has it, on disk now: what they typed is theirs, and moves the marks along. */
export const kept = (open: Open, version: string | null, saved: string): Open => ({
  ...open,
  version,
  saved,
  changed: open.changed && typedIn(open.changed, open.saved, saved),
});

/** `home` is the home's key: another home of the same name keeps its own. */
const keyOf = (home: string) => `myux.desk.unsaved:${home}`;
/** How long typing rests before it is kept on this computer. */
const REST = 400;

const left = new Map<string, Open | null>();
const waiting = new Map<string, ReturnType<typeof setTimeout>>();

function keep(home: string): void {
  clearTimeout(waiting.get(home));
  waiting.delete(home);
  const open = left.get(home);
  try {
    if (open && open.text !== open.saved) localStorage.setItem(keyOf(home), JSON.stringify(open));
    else localStorage.removeItem(keyOf(home));
  } catch {
    // no room for it on this computer: it stands as long as MY.UX is open, and an older one never comes back for it
    localStorage.removeItem(keyOf(home));
  }
}

/** Remembers what is open in this home; unsaved words are kept a moment after the typing rests. */
export function leave(home: string, open: Open | null): void {
  const had = left.get(home);
  if (had === open) return;
  left.set(home, open);
  const isTyped = (o: Open | null | undefined) => Boolean(o && o.text !== o.saved);
  if (isTyped(open)) {
    clearTimeout(waiting.get(home));
    waiting.set(
      home,
      setTimeout(() => keep(home), REST),
    );
  } else if (isTyped(had) || had === undefined) keep(home);
}

if (typeof window !== "undefined")
  window.addEventListener("pagehide", () => {
    for (const home of [...waiting.keys()]) keep(home);
  });

const isOpen = (v: unknown): v is Open => {
  const o = v as Partial<Open> | null;
  return (
    typeof o?.path === "string" &&
    typeof o.saved === "string" &&
    typeof o.text === "string" &&
    (o.version === null || typeof o.version === "string") &&
    (o.disk === "same" || o.disk === "changed" || o.disk === "gone")
  );
};

/** What was open in this home when the Desk was left. */
export function leftIn(home: string): Open | null {
  const now = left.get(home);
  if (now !== undefined) return now;
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(home)) ?? "null") as unknown;
    return isOpen(kept) ? kept : null;
  } catch {
    return null;
  }
}
