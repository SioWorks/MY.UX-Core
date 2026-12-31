import { randomUUID } from "node:crypto";
import { lstat, mkdir } from "node:fs/promises";
import path from "node:path";
import type { Moved } from "../../shared/bridge";
import { nameOf } from "../../shared/links";
import { type Marks, standingIn, typedIn, type Written, wroteIn } from "../../shared/written";
import { readKept } from "../disk/kept";
import { swapIn } from "../disk/swap";
import type { LastSeen } from "./lastseen";
import { moveEntry } from "./moves";
import { readNote, saveNote } from "./notes";

// THE MARKS, KEPT: what MY.UX wrote by itself into the files of a home, until the person accepts
// it. Kept on this computer, in the program's own place, each home by where it stands — it is
// what this person has still to look at, not knowledge, and git carries none of it.

/** Every home's marks: by the home's folder, by the file's path inside it. */
type Kept = Record<string, Record<string, Marks>>;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const areLines = (v: unknown) => Array.isArray(v) && v.every((l) => typeof l === "string");

/** A note MY.UX mended links in: what it held, and what it holds now. */
type Mended = { at: string; before: string; after: string };

/** Marks as they are written; anything else is none. */
function isMarks(v: unknown): v is Marks {
  return (
    isObject(v) &&
    (v.made === null || typeof v.made === "string") &&
    Array.isArray(v.places) &&
    v.places.every(
      (p) =>
        isObject(p) &&
        typeof p.line === "number" &&
        typeof p.why === "string" &&
        (p.above === null || typeof p.above === "string") &&
        areLines(p.was) &&
        areLines(p.put),
    )
  );
}

/** The marks kept in this file; `seen` is told of every note written, moved or gone here, so that none of it counts as a change from outside. Nothing here waits for it. */
export function keepWritten(
  file: string,
  seen?: Pick<LastSeen, "typed" | "wrote" | "moved" | "gone">,
) {
  async function read(): Promise<Kept> {
    const raw = await readKept(file);
    const kept: Kept = {};
    for (const [home, files] of Object.entries(isObject(raw) ? raw : {}))
      if (isObject(files))
        kept[home] = Object.fromEntries(
          Object.entries(files).filter((e): e is [string, Marks] => isMarks(e[1])),
        );
    return kept;
  }

  /** What is being written now: MY.UX closed meanwhile waits for it. */
  const underWay = new Set<Promise<unknown>>();
  function finish<T>(work: Promise<T>): Promise<T> {
    underWay.add(work);
    const over = () => void underWay.delete(work);
    work.then(over, over);
    return work;
  }

  // one change after another, in the order they were asked
  let working: Promise<unknown> = Promise.resolve();
  function change(home: string, how: (marks: Map<string, Marks>) => void): Promise<void> {
    const run = working.then(async () => {
      const kept = await read();
      const marks = new Map(Object.entries(kept[home] ?? {}));
      const before = JSON.stringify([...marks]);
      how(marks);
      if (JSON.stringify([...marks]) === before) return;
      if (marks.size) kept[home] = Object.fromEntries(marks);
      else delete kept[home];
      await mkdir(path.dirname(file), { recursive: true });
      await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, `${JSON.stringify(kept, null, 2)}\n`);
    });
    working = run.catch(() => undefined);
    return finish(run);
  }
  const put = (marks: Map<string, Marks>, at: string, now: Marks | null) => {
    if (now) marks.set(at, now);
    else marks.delete(at);
  };

  return {
    /** Ends when nothing is being written any more; null, when nothing is. */
    finished: (): Promise<void> | null =>
      underWay.size ? Promise.allSettled([...underWay]).then(() => undefined) : null,

    /** Every file of the home that is marked and there. */
    async all(home: string): Promise<Written[]> {
      await working;
      const out: Written[] = [];
      for (const [at, marks] of Object.entries((await read())[home] ?? {})) {
        const there = await lstat(path.join(home, ...at.split("/"))).catch(() => null);
        if (there?.isFile()) out.push({ path: at, ...marks });
      }
      return out;
    },

    /** MY.UX wrote this file: `before` is what it held, null when it was made. */
    async wrote(home: string, at: string, before: string | null, after: string, why: string) {
      void seen?.wrote(home, at, before, after);
      await change(home, (marks) =>
        put(marks, at, wroteIn(marks.get(at) ?? null, before, after, why)),
      );
    },

    /**
     * Saves a note, as `saveNote` does. With `why` it is MY.UX that writes, and what it writes is
     * marked; without, it is the person, and the marks there are follow what was typed.
     */
    save(
      home: string,
      at: string,
      text: string,
      basedOn: string | null,
      why?: string,
    ): Promise<{ version: string }> {
      return finish(this.saveNow(home, at, text, basedOn, why));
    },
    async saveNow(
      home: string,
      at: string,
      text: string,
      basedOn: string | null,
      why?: string,
    ): Promise<{ version: string }> {
      // MY.UX's own writing waits until its marks can be kept; the person's typing never does
      const kept = why === undefined ? await read().catch((): Kept => ({})) : await read();
      const marked = why !== undefined || kept[home]?.[at] !== undefined;
      const before =
        marked && basedOn !== null
          ? await readNote(home, at).then(
              (note) => note.text,
              () => null, // the save itself says what is wrong
            )
          : null;
      const saved = await saveNote(home, at, text, basedOn);
      if (why === undefined) void seen?.typed(home, at, text);
      if (why !== undefined) await this.wrote(home, at, before, text, why);
      else if (marked)
        await change(home, (marks) => {
          const had = marks.get(at);
          // a note made anew where a marked one stood: only what still stands in it is MY.UX's
          if (had)
            put(marks, at, before === null ? standingIn(had, text) : typedIn(had, before, text));
        }).catch(() => undefined); // the note is saved; its marks stand where they stood
      return saved;
    },

    /** The person accepts what was written into these files: their marks go, the files stay as they are. */
    accept: (home: string, paths: readonly string[]) =>
      change(home, (marks) => {
        for (const p of paths) marks.delete(p);
      }),

    /** A note or folder stands somewhere else now, and its marks with it; and MY.UX mended links in these notes, all of them marked in one go. */
    async moved(home: string, from: string, to: string, mended: readonly Mended[] = [], why = "") {
      void seen?.moved(home, from, to);
      for (const { at, before, after } of mended) void seen?.wrote(home, at, before, after);
      await change(home, (marks) => {
        for (const [p, had] of [...marks]) {
          if (p !== from && !p.startsWith(`${from}/`)) continue;
          marks.delete(p);
          marks.set(to + p.slice(from.length), had);
        }
        for (const { at, before, after } of mended)
          put(marks, at, wroteIn(marks.get(at) ?? null, before, after, why));
      });
    },

    /**
     * Moves or renames, as `moveEntry` does: the marks go along, and every note whose links were
     * mended is marked. MY.UX closed meanwhile waits for all of it, `then` too: half of the links
     * mended would leave the other half leading nowhere.
     */
    move(
      home: string,
      from: string,
      to: string,
      then?: (now: string) => Promise<unknown>,
    ): Promise<Moved> {
      return finish(this.moveNow(home, from, to, then));
    },
    async moveNow(
      home: string,
      from: string,
      to: string,
      then?: (now: string) => Promise<unknown>,
    ): Promise<Moved> {
      const [old, now] = [nameOf(from), nameOf(to)];
      const mended: Mended[] = [];
      const done = await moveEntry(home, from, to, (at, before, after) => {
        mended.push({ at, before, after });
      });
      const why = old === now ? `${old} moved` : `${old} is now ${now}`;
      await this.moved(home, from, done.path, mended, why);
      await then?.(done.path);
      return done;
    },

    /** A note, a folder or a brain is in the bin: nothing of it is left to accept. */
    async gone(home: string, at: string) {
      void seen?.gone(home, at);
      await change(home, (marks) => {
        for (const p of [...marks.keys()]) if (p === at || p.startsWith(`${at}/`)) marks.delete(p);
      });
    },
  };
}
