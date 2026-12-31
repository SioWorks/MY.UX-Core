import {
  type Differs,
  type Measured,
  type PartContext,
  type PartNotes,
  shareLook,
  usePart,
  useShared,
} from "@myux/kit";
import { type Glance, glanceOf } from "./glance";

// WHAT ONLY THE DESK'S TILES SAY beside the glance: how long each note is, which links lead nowhere,
// and what changed in the notes changed outside. Asked again whenever the glance is taken anew, once
// for all the tiles there are.

export type Counts = {
  notes: ReadonlyMap<string, Measured>;
  /** By path: what changed outside in it, in lines. */
  differs: ReadonlyMap<string, Differs>;
};
/** How many of the notes changed outside are held against how they were last seen, in each brain. */
const HELD = 6;

const by = <T extends { path: string }>(all: readonly T[]) => new Map(all.map((o) => [o.path, o]));
const brainOf = (path: string) => path.split("/")[1] ?? "";

/** The first few of each brain: a brain that stands alone shows its own. */
function few({ outside }: Glance): string[] {
  const many = new Map<string, number>();
  return outside.filter((path) => {
    const n = (many.get(brainOf(path)) ?? 0) + 1;
    many.set(brainOf(path), n);
    return n <= HELD;
  });
}

const shared = new WeakMap<PartNotes, ReturnType<typeof shareLook<Counts>>>();

function countsOf(notes: PartNotes, home: PartContext["home"]) {
  const there = shared.get(notes);
  if (there) return there;
  const glance = glanceOf(notes, home);
  const made = shareLook<Counts>(
    async () => {
      const now = glance.get();
      if (!now) return null;
      const [measured, differs] = await Promise.all([notes.measure(), notes.differs(few(now))]);
      return {
        notes: measured.ok ? by(measured.value) : new Map(),
        differs: differs.ok ? by(differs.value) : new Map(),
      };
    },
    (again) => glance.subscribe(again),
  );
  shared.set(notes, made);
  return made;
}

export function useCounts(): Counts | null {
  const { notes, home } = usePart();
  return useShared(notes ? countsOf(notes, home) : null);
}
