import { lstat, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import type { BrainHolds, Moved } from "../../shared/bridge";
import { linksIn, mendLinks, resolve } from "../../shared/links";
import { clashes, namesOf, PATH_LIMIT, Refused, within } from "../disk/guard";
import { moveHeld } from "../disk/swap";
import { foundationSet } from "./foundation";
import { allNotes, BRAINS, listBrains, readNote, saveNote } from "./notes";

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

async function taken(full: string): Promise<boolean> {
  try {
    await lstat(full);
    return true;
  } catch {
    return false;
  }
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
  if (await taken(full)) throw new Refused("exists");
  if (clashes(names[names.length - 1] ?? "", await readdir(path.dirname(full)))) {
    throw new Refused("same-name");
  }
  await mkdir(full);
  return relative;
}

/**
 * Moves or renames a note or a folder inside the brains. Every note whose
 * links led to what moved — and every moved note whose own paths no longer
 * lead where they led — is written anew, over the version it was read at; a
 * note changed in the meantime is left alone. `wrote` is told of each, with
 * what it held before.
 */
export async function moveEntry(
  home: string,
  from: string,
  to: string,
  wrote?: (path: string, before: string, after: string) => Promise<void>,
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
  if (!onlyCapitals) {
    if (await taken(toFull)) throw new Refused("exists");
    if (clashes(toNames[toNames.length - 1] ?? "", await readdir(path.dirname(toFull)))) {
      throw new Refused("same-name");
    }
  } else if ((await taken(toFull)) && !(await isSame(fromFull, toFull))) {
    // a disk that tells capitals apart may hold both: neither is written over
    throw new Refused("exists");
  }

  const moved = (p: string) =>
    p === from ? to : kind === "folder" && p.startsWith(`${from}/`) ? to + p.slice(from.length) : p;
  const before = await allNotes(home);
  const foundation = await foundationSet(home);
  const after = before.map(moved);
  if (after.some((p) => p.length > PATH_LIMIT)) throw new Refused("too-long");

  // what is to be written, worked out before anything moves
  const writes: {
    path: string;
    before: string;
    text: string;
    version: string;
    mended: number;
  }[] = [];
  for (const note of before) {
    let read: Awaited<ReturnType<typeof readNote>>;
    try {
      read = await readNote(home, note);
    } catch {
      continue;
    }
    const mended = mendLinks(
      read.text,
      note,
      moved(note),
      before,
      after,
      moved,
      foundation.has(note),
    );
    if (mended.mended > 0) {
      writes.push({
        path: moved(note),
        before: read.text,
        text: mended.text,
        version: read.version,
        mended: mended.mended,
      });
    }
  }

  if (onlyCapitals) {
    // a case-insensitive disk sees one name: step aside first
    const aside = path.join(path.dirname(fromFull), `.${path.basename(fromFull)}.myux-moving`);
    await moveHeld(fromFull, aside);
    try {
      await moveHeld(aside, toFull);
    } catch (error) {
      await moveHeld(aside, fromFull); // back where it stood: never left hidden
      throw error;
    }
  } else {
    await moveHeld(fromFull, toFull);
  }

  const notes: string[] = [];
  let links = 0;
  for (const w of writes) {
    try {
      await saveNote(home, w.path, w.text, w.version);
      notes.push(w.path);
      links += w.mended;
    } catch {
      continue; // changed by someone else in the meantime: theirs stands
    }
    await wrote?.(w.path, w.before, w.text);
  }
  return { path: to, links, notes };
}

/** Puts a note or folder inside a brain into the system's bin, through `toBin`. */
export async function trashEntry(
  home: string,
  relative: string,
  toBin: (full: string) => Promise<void>,
): Promise<string> {
  insideBrain(relative);
  const full = await within(home, relative);
  await kindOf(full);
  await toBin(full);
  return relative;
}

/** A brain's folder, whole: one name, right under `brains/`, a real folder and no shortcut. */
async function brainFolder(home: string, name: string): Promise<string> {
  if (!(await listBrains(home)).includes(name)) throw new Refused("missing");
  return within(home, `${BRAINS}/${name}`);
}

/** What goes along with a brain: its notes, the files MY.UX does not show, its git history; and how many notes elsewhere point into it. */
export async function brainHolds(home: string, name: string): Promise<BrainHolds> {
  const top = await brainFolder(home, name);
  const held: BrainHolds = { notes: 0, others: 0, git: false, pointing: 0 };
  const all = await allNotes(home);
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
    let text: string;
    try {
      ({ text } = await readNote(home, note));
    } catch {
      continue; // not a note MY.UX could read: it points nowhere
    }
    const points = linksIn(text, foundation.has(note)).some((link) =>
      resolve(note, link, all)?.startsWith(inside),
    );
    if (points) held.pointing++;
  }
  return held;
}

/** Puts a brain into the system's bin, its whole folder, through `toBin`. Never `brains/` itself, never a folder inside a brain. */
export async function trashBrain(
  home: string,
  name: string,
  toBin: (full: string) => Promise<void>,
): Promise<string> {
  await toBin(await brainFolder(home, name));
  return name;
}
