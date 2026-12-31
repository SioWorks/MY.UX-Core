import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import type { Differs, Looked } from "../../shared/bridge";
import { changedIn } from "../../shared/changed";
import { linesOf, wroteIn } from "../../shared/written";
import { isThere, textOf } from "../disk/guard";
import { moveHeld, swapIn } from "../disk/swap";
import { allNotes, readNote } from "./notes";

// EACH NOTE AS IT WAS LAST SEEN, so that a note opened after a change can show what is new in it. A
// copy of every note of a home lies in the program's own place on this computer, in the same
// folders, as plain files: what this person has looked at, not knowledge, and git carries none of
// it. A home met for the first time counts as seen, whole. The copy follows what the person saves
// and what MY.UX writes itself; it stands still while anybody else writes, until the note is opened.

/** The file that says a home was met, beside its copies, and which of its notes were found gone, and when; no note is called so. */
const MET = "home.json";
type Met = { home: string; gone?: Record<string, number> };
/** A copy whose note is gone is kept this long: a file renamed elsewhere is found again by it. */
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;
/** A note counts as another one renamed when this share of its lines is the same. */
const RENAMED = 0.5;
/** How many notes are copied at a time. */
const AT_ONCE = 8;

const isNote = (name: string) => name.toLowerCase().endsWith(".md");

/** How many lines two texts share, as a share of the longer one. */
function shared(a: string, b: string): number {
  const [x, y] = [linesOf(a), linesOf(b)].map((all) => all.filter((l) => l.trim())) as [
    string[],
    string[],
  ];
  const known = new Set(x);
  return y.filter((l) => known.has(l)).length / Math.max(1, x.length, y.length);
}

/** The copies kept in this folder, one below it for each home. */
export function keepLastSeen(folder: string, tell: (error: unknown) => void = console.error) {
  const placeOf = (home: string) =>
    path.join(folder, createHash("sha256").update(home).digest("hex").slice(0, 16));
  const copyOf = (home: string, at: string) => path.join(placeOf(home), ...at.split("/"));

  async function put(home: string, at: string, text: string): Promise<void> {
    const file = copyOf(home, at);
    await mkdir(path.dirname(file), { recursive: true });
    await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, text);
  }
  /** The copy of a note; null where there is none. */
  const copied = (home: string, at: string): Promise<string | null> =>
    readFile(copyOf(home, at)).then(
      (bytes) => textOf(bytes),
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
        throw error;
      },
    );

  /** Every copy below a folder of the home, by its note's path. */
  async function copies(home: string, below = ""): Promise<string[]> {
    const names = await readdir(path.join(placeOf(home), ...below.split("/")), {
      withFileTypes: true,
    }).catch(() => []);
    const out: string[] = [];
    for (const e of names) {
      const at = below ? `${below}/${e.name}` : e.name;
      if (e.isDirectory()) out.push(...(await copies(home, at)));
      else if (isNote(e.name)) out.push(at);
    }
    return out;
  }
  const noteOf = (home: string, at: string) => path.join(home, ...at.split("/"));

  const metAt = (home: string) => path.join(placeOf(home), MET);
  const write = (home: string, met: Met) =>
    swapIn(
      `${metAt(home)}.${randomUUID()}.myux-tmp`,
      metAt(home),
      `${JSON.stringify(met, null, 2)}\n`,
    );

  /** Copies long without a note go: counted from the start that first found the note gone, however long ago it was last seen. */
  async function tidy(home: string): Promise<void> {
    const read = await readFile(metAt(home), "utf8");
    let had: Record<string, number> = {};
    try {
      had = (JSON.parse(read) as Met).gone ?? {};
    } catch {
      // not to be read: what is gone counts from now
    }
    const gone: Record<string, number> = {};
    for (const at of await copies(home)) {
      if (await isThere(noteOf(home, at))) continue;
      const since = had[at] ?? Date.now();
      if (Date.now() - since > KEPT_MS) await rm(copyOf(home, at), { force: true });
      else gone[at] = since;
    }
    if (JSON.stringify(gone) !== JSON.stringify(had)) await write(home, { home, gone });
  }

  /** A home opened: met for the first time, all its notes are copied. */
  async function meet(home: string): Promise<void> {
    if (await isThere(metAt(home))) return tidy(home);
    const notes = [...(await allNotes(home))];
    const next = async (): Promise<void> => {
      for (let at = notes.pop(); at !== undefined; at = notes.pop()) {
        // one that is no text, or too large, is not shown by MY.UX either
        const read = await readNote(home, at).catch(() => null);
        // one that cannot be copied is new when it is opened; the others are met all the same
        if (read) await put(home, at, read.text).catch(tell);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    await mkdir(placeOf(home), { recursive: true });
    await write(home, { home });
  }

  /** The copies whose note is gone, by brain: each brain is looked through once, however many of its notes are asked about. */
  type Gone = (top: string) => Promise<string[]>;
  function goneIn(home: string): Gone {
    const known = new Map<string, Promise<string[]>>();
    const look = async (top: string) => {
      const all = await copies(home, top);
      const there = await Promise.all(all.map((at) => isThere(noteOf(home, at))));
      return all.filter((_, i) => !there[i]);
    };
    return (top) => {
      const had = known.get(top) ?? look(top);
      known.set(top, had);
      return had;
    };
  }

  /** A note without a copy may be one renamed elsewhere: the copy whose note is gone, most like it, and where it lies. */
  async function likest(home: string, at: string, text: string, gone = goneIn(home)) {
    const top = at.split("/").slice(0, 2).join("/");
    if (!at.includes("/")) return null;
    let best: { from: string; was: string; share: number } | null = null;
    for (const from of await gone(top)) {
      const was = await copied(home, from);
      const share = was === null ? 0 : shared(was, text);
      if (was !== null && share >= RENAMED && share > (best?.share ?? 0))
        best = { from, was, share };
    }
    return best;
  }
  /** That copy becomes the note's own. */
  async function renamed(home: string, at: string, text: string): Promise<string | null> {
    const best = await likest(home, at, text);
    if (best) await rm(copyOf(home, best.from), { force: true });
    return best?.was ?? null;
  }

  // one after another, in the order they were asked; what fails here never stops what was asked for
  let working: Promise<unknown> = Promise.resolve();
  function next<T>(work: () => Promise<T>, otherwise: T): Promise<T> {
    const run = working.then(work).catch((error: unknown) => {
      tell(error);
      return otherwise;
    });
    working = run;
    return run;
  }

  /** Homes being met now, and whether it is for the first time. */
  const meeting = new Map<string, Promise<boolean>>();

  return {
    meet(home: string): Promise<void> {
      const first = isThere(metAt(home)).then((met) => !met);
      meeting.set(home, first);
      return next(() => meet(home), undefined).finally(() => {
        if (meeting.get(home) === first) meeting.delete(home);
      });
    },

    /** A note opened: as it stands, and as it was last seen — null for one never met. From now on it is seen as it stands. */
    async look(home: string, at: string): Promise<Looked> {
      const note = await readNote(home, at);
      // all of it counts as seen, and copying a large home takes a while: this one does not wait for it
      if (await meeting.get(home)) {
        void next(() => put(home, at, note.text), undefined);
        return { ...note, was: note.text };
      }
      const was = await next(async () => {
        const had = (await copied(home, at)) ?? (await renamed(home, at, note.text));
        if (had !== note.text) await put(home, at, note.text);
        return had;
      }, note.text);
      return { ...note, was };
    },

    /** How notes differ from how they were last seen, for a list that names them: nothing counts as seen by it. One that went meanwhile, or cannot be read, is left out; the others are told. */
    async differs(home: string, paths: readonly string[]): Promise<Differs[]> {
      const gone = goneIn(home);
      const out: Differs[] = [];
      for (const at of paths) {
        const note = await readNote(home, at).catch(() => null);
        if (!note) continue;
        const { text } = note;
        // each in a turn of its own: a note opened meanwhile waits for one of them, not for all
        const was = await next(
          async () => (await copied(home, at)) ?? (await likest(home, at, text, gone))?.was ?? null,
          text,
        );
        const places = was === null ? [] : (wroteIn(null, was, text, "")?.places ?? []);
        out.push({ path: at, made: was === null, changed: changedIn(text, places) });
      }
      return out;
    },

    /** The person saved it: that is how they know it. */
    typed: (home: string, at: string, text: string): Promise<void> =>
      next(() => put(home, at, text), undefined),

    /** MY.UX wrote it itself, and marks that its own way: no change from outside. What came from there before, and was not looked at, still is. */
    wrote: (home: string, at: string, before: string | null, after: string): Promise<void> =>
      next(async () => {
        if (before === null) await put(home, at, (await readNote(home, at)).text);
        else if ((await copied(home, at)) === before) await put(home, at, after);
      }, undefined),

    /** A note or folder stands somewhere else now, and its copies with it. */
    moved: (home: string, from: string, to: string): Promise<void> =>
      next(async () => {
        const [was, now] = [copyOf(home, from), copyOf(home, to)];
        if (from === to || !(await isThere(was))) return;
        await mkdir(path.dirname(now), { recursive: true });
        // only its capitals differ: on a disk that does not tell them apart it is there already
        if (was.toLowerCase() !== now.toLowerCase())
          await rm(now, { recursive: true, force: true });
        await moveHeld(was, now);
      }, undefined),

    /** A note, a folder or a brain is in the bin: no copy of it is kept. */
    gone: (home: string, at: string): Promise<void> =>
      next(() => rm(copyOf(home, at), { recursive: true, force: true }), undefined),
  };
}

export type LastSeen = ReturnType<typeof keepLastSeen>;
