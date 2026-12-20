import { lstat, mkdir, readdir, rename } from "node:fs/promises";
import path from "node:path";
import type { Moved } from "../shared/bridge";
import { mendLinks } from "../shared/links";
import { foundationSet } from "./foundation";
import { clashes, namesOf, PATH_LIMIT, Refused, within } from "./guard";
import { allNotes, BRAINS, readNote, saveNote } from "./notes";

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
 * note changed in the meantime is left alone.
 */
export async function moveEntry(home: string, from: string, to: string): Promise<Moved> {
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
  }

  const moved = (p: string) =>
    p === from ? to : kind === "folder" && p.startsWith(`${from}/`) ? to + p.slice(from.length) : p;
  const before = await allNotes(home);
  const foundation = await foundationSet(home);
  const after = before.map(moved);
  if (after.some((p) => p.length > PATH_LIMIT)) throw new Refused("too-long");

  // what is to be written, worked out before anything moves
  const writes: { path: string; text: string; version: string; mended: number }[] = [];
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
        text: mended.text,
        version: read.version,
        mended: mended.mended,
      });
    }
  }

  if (onlyCapitals) {
    // a case-insensitive disk sees one name: step aside first
    const aside = path.join(path.dirname(fromFull), `.${path.basename(fromFull)}.myux-moving`);
    await rename(fromFull, aside);
    await rename(aside, toFull);
  } else {
    await rename(fromFull, toFull);
  }

  const notes: string[] = [];
  let links = 0;
  for (const w of writes) {
    try {
      await saveNote(home, w.path, w.text, w.version);
      notes.push(w.path);
      links += w.mended;
    } catch {
      // changed by someone else in the meantime: theirs stands
    }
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
