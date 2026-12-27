import { type FoundationFile, type NoteEntry, type PartNotes, useNewest, usePart } from "@myux/kit";
import { useEffect, useState } from "react";
import { changedSince, readSeen, SEEN, seenKey } from "./seen";

// A glance at the brains — each with its notes and the note changed last; the
// notes changed outside since they were looked at; how many changed on each of
// the last seven days; the foundation — kept up to date as the disk changes.
// The tile, the tab's count and its menu share it.

export type BrainGlance = { name: string; notes: number; last: string | null };
export type Glance = {
  brains: BrainGlance[];
  notes: number;
  /** Notes changed outside since they were looked at here, the last changed first. */
  outside: string[];
  /** Notes changed on each of the last seven days, today last. */
  week: { day: string; count: number }[];
  foundation: FoundationFile[];
};

const DAY = 24 * 60 * 60 * 1000;

function weekOf(entries: NoteEntry[]): Glance["week"] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const start = today.getTime() - (6 - i) * DAY;
    return {
      day: new Date(start).toLocaleDateString(undefined, { weekday: "short" }),
      count: entries.filter((e) => (e.changed ?? 0) >= start && (e.changed ?? 0) < start + DAY)
        .length,
    };
  });
}

async function look(notes: PartNotes, home: string): Promise<Glance | null> {
  const brains = await notes.brains.list();
  if (!brains.ok) return null;
  const all: NoteEntry[] = [];
  const each: BrainGlance[] = [];
  for (const brain of brains.value) {
    const listed = await notes.list(brain);
    const mine = listed.ok ? listed.value.filter((e) => e.kind === "note") : [];
    all.push(...mine);
    const last = mine.reduce<NoteEntry | null>(
      (a, b) => ((b.changed ?? 0) > (a?.changed ?? -1) ? b : a),
      null,
    );
    each.push({
      name: brain,
      notes: mine.length,
      last: last ? (last.path.split("/").pop()?.replace(/\.md$/i, "") ?? null) : null,
    });
  }
  const seen = readSeen(seenKey(home));
  const foundation = await notes.foundation();
  // what MY.UX wrote itself did not come from outside
  const written = await notes.written();
  const own = new Set(written.ok ? written.value.map((w) => w.path) : []);
  return {
    brains: each,
    notes: all.length,
    outside: all
      .filter((e) => !own.has(e.path) && changedSince(e, seen))
      .sort((a, b) => (b.changed ?? 0) - (a.changed ?? 0))
      .map((e) => e.path),
    week: weekOf(all),
    foundation: foundation.ok ? foundation.value : [],
  };
}

/** The last glance, for the next that looks: a menu opens with what is known, and takes in the rest. */
const last = new WeakMap<PartNotes, Glance>();

export function useGlance(): Glance | null {
  const { notes, home } = usePart();
  const [glance, setGlance] = useState<Glance | null>(() => (notes && last.get(notes)) ?? null);
  const newest = useNewest();
  useEffect(() => {
    if (!notes) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () =>
      void newest(() => look(notes, home.name)).then((g) => {
        if (!g) return;
        last.set(notes, g);
        setGlance(g);
      });
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 200);
    };
    refresh();
    const stop = notes.onChange(soon);
    window.addEventListener(SEEN, soon);
    return () => {
      stop();
      window.removeEventListener(SEEN, soon);
      clearTimeout(timer);
    };
  }, [notes, home.name, newest]);
  return glance;
}
