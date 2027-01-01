import { lstat, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import type { BrainHolds, Moved } from "../../shared/bridge";
import { mendLinks, needMending, resolve } from "../../shared/links";
import { clashes, isThere, namesOf, PATH_LIMIT, Refused, within } from "../disk/guard";
import { moveHeld } from "../disk/swap";
import { foundationSet } from "./foundation";
import { readAll } from "./measure";
import { BRAINS, betweenSaves, listBrains, readNote, saveNote } from "./notes";

// THE TREE'S CHANGES: a folder made, a note or folder moved or renamed — every
// link that led to it mended — and either put in the system's bin. Only inside
// a brain: a brain itself is made, never moved or binned, here.

/** The names of a path that stands inside a brain — never `brains/` or a brain itself. */
function insideBrain(relative: string): string[] {
  const names = namesOf(relative);
  if (names.length < 3 || names[0] !== BRAINS) throw new Refused("outside");
  return names;
}

const key = (p: string) => p.normalize("NFC").toLowerCase();

async function kindOf(full: string): Promise<"note" | "folder"> {
  let info: Awaited<ReturnType<typeof lstat>>;
  try {
    info = await lstat(full);
  } catch {
    throw new Refused("missing");
  }
  if (info.isDirectory()) return "folder";
  if (info.isFile() && full.toLowerCase().endsWith(".md")) return "note";
  throw new Refused("not-a-note");
}

/** Whether two names on the disk are one and the same thing: a disk that does not tell capitals apart sees one. */
async function isSame(a: string, b: string): Promise<boolean> {
  const [one, other] = await Promise.all([lstat(a), lstat(b)]);
  return one.dev === other.dev && one.ino === other.ino;
}

/** Makes an empty folder inside a brain — never over anything, or beside one differing only in capitals. */
export async function makeFolder(home: string, relative: string): Promise<string> {
  const names = insideBrain(relative);
  const full = await within(home, relative);
  if (await isThere(full)) throw new Refused("exists");
  if (clashes(names[names.length - 1] ?? "", await readdir(path.dirname(full)))) {
    throw new Refused("same-name");
  }
  await mkdir(full);
  return relative;
}

/** The moves, and what goes into the bin, one after another in the order they were asked: each one works out from the whole home what is to be written, and two at once would each not know of the other. */
let moving: Promise<unknown> = Promise.resolve();
function next<T>(work: () => Promise<T>): Promise<T> {
  const run = moving.then(work);
  moving = run.catch(() => undefined);
  return run;
}

type Wrote = (path: string, before: string, after: string) => void;

/**
 * Moves or renames a note or a folder inside the brains. Every note whose
 * links led to what moved — and every moved note whose own paths no longer
 * lead where they led — is written anew, over the version it was read at; one
 * that somebody else changed in the meantime is read again, and only its links
 * are written into theirs. What could not be written is named. `wrote` is told
 * of each, with what it held before.
 */
export const moveEntry = (
  home: string,
  from: string,
  to: string,
  wrote?: Wrote,
  ways?: Parameters<typeof moveHeld>[2],
): Promise<Moved> => next(() => moveNow(home, from, to, wrote, ways));

async function moveNow(
  home: string,
  from: string,
  to: string,
  wrote: Wrote | undefined,
  ways: Parameters<typeof moveHeld>[2],
): Promise<Moved> {
  insideBrain(from);
  const toNames = insideBrain(to);
  const fromFull = await within(home, from);
  const kind = await kindOf(fromFull);
  if (from === to) return { path: to, links: 0, notes: [] };
  if (kind === "note" && !to.toLowerCase().endsWith(".md")) throw new Refused("not-a-note");
  if (kind === "folder" && key(to).startsWith(`${key(from)}/`)) throw new Refused("into-itself");

  const toFull = await within(home, to);
  const onlyCapitals = key(from) === key(to);
  /** Refuses where another thing stands already. */
  const free = async () => {
    if (await isThere(toFull)) throw new Refused("exists");
    if (clashes(toNames[toNames.length - 1] ?? "", await readdir(path.dirname(toFull)))) {
      throw new Refused("same-name");
    }
  };
  if (!onlyCapitals) await free();
  else if ((await isThere(toFull)) && !(await isSame(fromFull, toFull))) {
    // a disk that tells capitals apart may hold both: neither is written over
    throw new Refused("exists");
  }

  const moved = (p: string) =>
    p === from ? to : kind === "folder" && p.startsWith(`${from}/`) ? to + p.slice(from.length) : p;
  const { notes: before, read: known } = await readAll(home);
  const foundation = await foundationSet(home);
  const after = before.map(moved);
  // one that stands still is no longer by this than it was
  if (after.some((p, i) => p !== before[i] && p.length > PATH_LIMIT)) throw new Refused("too-long");

  /** A note as it stands on disk at `at`, and as it will stand with its links mended; null, where none is to be. */
  const mendedAt = async (note: string, at = note) => {
    const read = await readNote(home, at);
    const { text, mended } = mendLinks(
      read.text,
      note,
      moved(note),
      before,
      after,
      moved,
      foundation.has(note),
    );
    return mended > 0 ? { before: read.text, text, version: read.version, mended } : null;
  };

  // what is to be written, worked out before anything moves
  const writes: { note: string; ready: Awaited<ReturnType<typeof mendedAt>> }[] = [];
  const moves = { before, after, moved };
  for (const note of before) {
    // opened only where one of its links has to be written, as far as is known: in a large home those are few
    const its = known.get(note);
    const isKnown = its !== undefined && its.words !== null;
    if (isKnown && !needMending(its.links, note, moved(note), moves, foundation.has(note)))
      continue;
    try {
      const ready = await mendedAt(note);
      if (ready) writes.push({ note, ready });
    } catch (error) {
      // no text, or gone: no link of it is known. One the computer holds for a moment is asked again after the move.
      if (!(error instanceof Refused)) writes.push({ note, ready: null });
    }
  }

  await betweenSaves(async () => {
    if (!onlyCapitals) {
      // looked at again right before: a large home takes a while to read, and somebody may have made one there
      await moveHeld(fromFull, toFull, { ...ways, still: free });
      return;
    }
    // a case-insensitive disk sees one name: step aside first
    const aside = path.join(path.dirname(fromFull), `.${path.basename(fromFull)}.myux-moving`);
    await moveHeld(fromFull, aside, ways);
    try {
      await moveHeld(aside, toFull, ways);
    } catch (error) {
      await moveHeld(aside, fromFull, ways); // back where it stood: never left hidden
      throw error;
    }
  });

  const notes: string[] = [];
  const left: string[] = [];
  let links = 0;
  for (const { note, ready } of writes) {
    const at = moved(note);
    /** Writes the links in; false, when somebody else wrote the note since it was read. */
    const write = async (now: typeof ready): Promise<boolean> => {
      if (!now) return true;
      try {
        await saveNote(home, at, now.text, now.version);
      } catch (error) {
        if (error instanceof Refused && error.reason === "changed") return false;
        throw error;
      }
      notes.push(at);
      links += now.mended;
      wrote?.(at, now.before, now.text);
      return true;
    };
    try {
      // theirs stands, and the links are written into it
      if (ready && (await write(ready))) continue;
      if (!(await write(await mendedAt(note, at)))) left.push(at);
    } catch (error) {
      const gone = error instanceof Refused && error.reason === "missing";
      // one that never could be read may hold no such link: nothing is known of it
      if (ready && !gone) left.push(at);
    }
  }
  return { path: to, links, notes, ...(left.length ? { left } : {}) };
}

/** Puts a note or folder inside a brain into the system's bin, through `toBin`. */
export const trashEntry = (
  home: string,
  relative: string,
  toBin: (full: string) => Promise<void>,
): Promise<string> =>
  next(async () => {
    insideBrain(relative);
    const full = await within(home, relative);
    await kindOf(full);
    await toBin(full);
    return relative;
  });

/** A brain's folder, whole: one name, right under `brains/`, a real folder and no shortcut. */
async function brainFolder(home: string, name: string): Promise<string> {
  if (!(await listBrains(home)).includes(name)) throw new Refused("missing");
  return within(home, `${BRAINS}/${name}`);
}

/** What goes along with a brain: its notes, the files MY.UX does not show, its git history; and how many notes elsewhere point into it. */
export async function brainHolds(home: string, name: string): Promise<BrainHolds> {
  const top = await brainFolder(home, name);
  const held: BrainHolds = { notes: 0, others: 0, git: false, pointing: 0 };
  const { notes: all, read } = await readAll(home);
  const inside = `${BRAINS}/${name}/`;
  held.notes = all.filter((p) => p.startsWith(inside)).length;
  let files = 0;
  async function count(dir: string): Promise<void> {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.name === ".git") held.git = true;
      else if (e.isDirectory()) await count(path.join(dir, e.name));
      else if (e.name !== ".DS_Store" && e.name !== "Thumbs.db") files++;
    }
  }
  await count(top);
  held.others = Math.max(0, files - held.notes);
  const foundation = await foundationSet(home);
  for (const note of all) {
    if (note.startsWith(inside)) continue;
    const points = read
      .get(note)
      ?.links.some(
        (link) =>
          (link.kind !== "import" || foundation.has(note)) &&
          resolve(note, link, all)?.startsWith(inside),
      );
    if (points) held.pointing++;
  }
  return held;
}

/** Puts a brain into the system's bin, its whole folder, through `toBin`. Never `brains/` itself, never a folder inside a brain. */
export const trashBrain = (
  home: string,
  name: string,
  toBin: (full: string) => Promise<void>,
): Promise<string> =>
  next(async () => {
    await toBin(await brainFolder(home, name));
    return name;
  });
