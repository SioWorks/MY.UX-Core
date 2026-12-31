import type { NoteEntry } from "@myux/kit";
import { useCallback, useState } from "react";
import { keptUnder } from "./place";

// WHAT WAS LOOKED AT: when each note was last opened here. A note changed
// after that — or after the Desk first opened on this computer — carries the
// dot, and counts on the tile as changed outside. Kept on this computer: it is
// how this computer shows things, not knowledge.

export type Seen = { since: number; notes: Record<string, number> };

export const seenKey = (home: { name: string; key: string }): string =>
  keptUnder(`myux.desk.seen:${home.name}`, `myux.desk.seen:${home.key}`);

/** A change within this long of a look is the look's own. */
const LOOK_SLACK = 1000;

export function readSeen(key: string): Seen {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "null") as Seen | null;
    if (kept && typeof kept.since === "number" && kept.notes) return kept;
  } catch {
    // a broken record starts again
  }
  const fresh = { since: Date.now(), notes: {} };
  localStorage.setItem(key, JSON.stringify(fresh));
  return fresh;
}

/** Said when something was looked at: what counts the changed notes counts again. */
export const SEEN = "myux:desk:seen";

export function writeSeen(key: string, seen: Seen): void {
  localStorage.setItem(key, JSON.stringify(seen));
  window.dispatchEvent(new Event(SEEN));
}

/** Whether a note changed outside since it was last looked at here. */
export function changedSince(entry: NoteEntry, seen: Seen): boolean {
  return (
    entry.kind === "note" &&
    (entry.changed ?? 0) > (seen.notes[entry.path] ?? seen.since) + LOOK_SLACK
  );
}

/** The same for the Desk's page: read once, kept with every look. */
export function useSeen(home: { name: string; key: string }) {
  const key = seenKey(home);
  const [seen, setSeen] = useState<Seen>(() => readSeen(key));
  const keepSeen = useCallback(
    (change: (notes: Record<string, number>) => Record<string, number>) =>
      setSeen((s) => {
        const next = { since: s.since, notes: change({ ...s.notes }) };
        writeSeen(key, next);
        return next;
      }),
    [key],
  );
  const markSeen = useCallback(
    (paths: string[]) =>
      keepSeen((n) => {
        for (const p of paths) n[p] = Date.now();
        return n;
      }),
    [keepSeen],
  );
  return { seen, keepSeen, markSeen };
}
