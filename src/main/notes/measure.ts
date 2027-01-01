import { lstat } from "node:fs/promises";
import path from "node:path";
import type { Measured, Pointer } from "../../shared/bridge";
import { type Link, linksIn, normalise, resolve } from "../../shared/links";
import { isThere, within } from "../disk/guard";
import { wordsIn } from "./foundation";
import { allNotes, oneLook, readNote } from "./notes";

// THE NOTES, MEASURED: how many words each holds, which of its links lead nowhere, and who points at
// a note. Every note of the home is read for it once; after that only one that changed on disk.
// Nothing of it is written down: it is worked out again when MY.UX starts.

/**
 * What was read of a note, while it stands on disk as it stood then; its `@` imports are among the links,
 * wherever it stands. No words: it could not be read. `settled`: its time was well past when it was read.
 */
type Read = { stood: string; settled: boolean; words: number | null; links: Link[] };

/** Some disks count time in steps of two seconds: two changes within one look alike, if the note stays as long as it was. */
const STEP_MS = 2500;

/** How many notes are read at a time. */
const AT_ONCE = 8;

const folderOf = (at: string) => at.slice(0, Math.max(0, at.lastIndexOf("/")));
/** A name with the ending of another kind of file — a picture's: what MY.UX does not list, it does not call lost. */
const ANOTHER_KIND = /\.(?!md$)[a-z][a-z0-9]{1,4}$/i;

/** Whether a link leads nowhere: to no note, and to nothing else that lies in the home. What leads out of the home is not known here. */
async function isLost(home: string, from: string, link: Link, notes: readonly string[]) {
  if (resolve(from, link, notes) !== null) return false;
  if (link.kind === "name") return !ANOTHER_KIND.test(link.target);
  let target = link.target.split("#")[0] ?? "";
  try {
    target = decodeURIComponent(target);
  } catch {
    // a path that is not percent-encoded is taken as it is
  }
  const at = normalise(`${folderOf(from)}/${target}`);
  if (!at) return false;
  // a folder on the way that is gone is a no of the guards': nothing is there either
  const full = await within(home, at).catch(() => null);
  return full === null || !(await isThere(full));
}

/** What is remembered, of the home asked for last. */
let of = "";
let known = new Map<string, Read>();

async function read(home: string, at: string): Promise<Read> {
  const asked = Date.now();
  const { mtimeMs, ctimeMs, size } = await lstat(path.join(home, ...at.split("/")));
  // one put back with its old time has a new one of its own all the same
  const stood = `${mtimeMs}/${ctimeMs}/${size}`;
  const had = of === home ? known.get(at) : undefined;
  if (had?.settled && had.stood === stood) return had;
  const note = await readNote(home, at).catch(() => null);
  return {
    stood,
    settled: asked - Math.max(mtimeMs, ctimeMs) > STEP_MS,
    words: note && wordsIn(note.text),
    links: note ? linksIn(note.text, true) : [],
  };
}

/** Every note of the home, and what was read of each. */
export const readAll = (home: string): Promise<{ notes: string[]; read: Map<string, Read> }> =>
  oneLook(`${home}\nread`, async () => {
    const notes = await allNotes(home);
    const now = new Map<string, Read>();
    const waiting = [...notes];
    const next = async (): Promise<void> => {
      for (let at = waiting.pop(); at !== undefined; at = waiting.pop()) {
        // one that went while the others were read is no note any more
        const found = await read(home, at).catch(() => null);
        if (found) now.set(at, found);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    [of, known] = [home, now];
    return { notes, read: now };
  });

/** Measures the notes of a home. */
export async function measure(home: string): Promise<Measured[]> {
  const { notes, read } = await readAll(home);
  const out: Measured[] = [];
  for (const at of notes) {
    const found = read.get(at);
    if (!found) continue;
    const lost: Measured["lost"] = [];
    for (const link of found.links)
      if (link.kind !== "import" && (await isLost(home, at, link, notes)))
        lost.push({ line: link.line, to: link.target });
    out.push({ path: at, words: found.words, lost });
  }
  return out;
}

/** Every note that links to this one: a path or a name that leads to it — or, from a file of the foundation in `imports`, an `@` import. */
export async function pointedFrom(
  home: string,
  relative: string,
  imports: ReadonlySet<string> = new Set(),
): Promise<Pointer[]> {
  await within(home, relative);
  const { notes, read } = await readAll(home);
  const found: Pointer[] = [];
  for (const path of notes) {
    if (path === relative) continue;
    for (const link of read.get(path)?.links ?? []) {
      if (link.kind === "import" && !imports.has(path)) continue;
      if (resolve(path, link, notes) === relative) found.push({ path, line: link.line });
    }
  }
  return found;
}
