import {
  type FoundationFile,
  type NoteEntry,
  type PartContext,
  type PartNotes,
  type SharedLook,
  shareLook,
  usePart,
  useShared,
} from "@myux/kit";
import { changedSince, readSeen, SEEN, seenKey } from "./seen";

// A glance at the brains — each with its notes, the one changed last first; the
// notes changed outside since they were looked at; the foundation — kept up to
// date as the disk changes. One look is shared by all that show it: the tiles, the
// tab's count, its menu.

export type GlanceNote = { path: string; changed: number };
export type BrainGlance = { name: string; notes: number; newest: GlanceNote[] };
export type Glance = {
  brains: BrainGlance[];
  notes: number;
  /** Notes changed outside since they were looked at here, the last changed first. */
  outside: string[];
  foundation: FoundationFile[];
};

async function look(notes: PartNotes, home: PartContext["home"]): Promise<Glance | null> {
  const brains = await notes.brains.list();
  if (!brains.ok) return null;
  const all: NoteEntry[] = [];
  const each: BrainGlance[] = [];
  for (const brain of brains.value) {
    const listed = await notes.list(brain);
    const mine = listed.ok ? listed.value.filter((e) => e.kind === "note") : [];
    all.push(...mine);
    each.push({
      name: brain,
      notes: mine.length,
      newest: mine
        .map((e) => ({ path: e.path, changed: e.changed ?? 0 }))
        .sort((a, b) => b.changed - a.changed),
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
    foundation: foundation.ok ? foundation.value : [],
  };
}

const glances = new WeakMap<PartNotes, SharedLook<Glance>>();

/** The glance of this home, followed while anything shows it. */
export function glanceOf(notes: PartNotes, home: PartContext["home"]): SharedLook<Glance> {
  const there = glances.get(notes);
  if (there) return there;
  const shared = shareLook(
    () => look(notes, home),
    (again) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const soon = () => {
        clearTimeout(timer);
        timer = setTimeout(again, 200);
      };
      const stop = notes.onChange(soon);
      window.addEventListener(SEEN, soon);
      return () => {
        stop();
        window.removeEventListener(SEEN, soon);
        clearTimeout(timer);
      };
    },
  );
  glances.set(notes, shared);
  return shared;
}

export function useGlance(): Glance | null {
  const { notes, home } = usePart();
  return useShared(notes ? glanceOf(notes, home) : null);
}
