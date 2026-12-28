import { lstat } from "node:fs/promises";
import path from "node:path";
import type { Measured } from "../../shared/bridge";
import { type Link, linksIn, normalise, resolve } from "../../shared/links";
import { within } from "../disk/guard";
import { wordsIn } from "./foundation";
import { allNotes, readNote } from "./notes";

// THE NOTES, MEASURED: how many words each holds, and which of its links lead nowhere. Every note of
// the home is read for it once; after that only one that changed on disk. Nothing of it is written
// down: it is worked out again when MY.UX starts.

/** What was read of a note, while it stands on disk as it stood then. */
type Read = { stood: string; words: number | null; links: Link[] };

/** How many notes are read at a time. */
const AT_ONCE = 8;

const folderOf = (at: string) => at.slice(0, Math.max(0, at.lastIndexOf("/")));
const isThere = (full: string) =>
  lstat(full).then(
    () => true,
    () => false,
  );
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

/** Measures the notes of a home, and remembers what it read of the one asked for last. */
export function measurer() {
  let of = "";
  let known = new Map<string, Read>();

  async function read(home: string, at: string): Promise<Read> {
    const { mtimeMs, size } = await lstat(path.join(home, ...at.split("/")));
    const stood = `${mtimeMs}/${size}`;
    const had = known.get(at);
    if (had?.stood === stood) return had;
    const note = await readNote(home, at).catch(() => null);
    return {
      stood,
      words: note && wordsIn(note.text),
      links: note ? linksIn(note.text) : [],
    };
  }

  return async function measure(home: string): Promise<Measured[]> {
    if (of !== home) known = new Map();
    of = home;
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
    if (of === home) known = now;
    const out: Measured[] = [];
    for (const at of notes) {
      const found = now.get(at);
      if (!found) continue;
      const lost: Measured["lost"] = [];
      for (const link of found.links)
        if (await isLost(home, at, link, notes)) lost.push({ line: link.line, to: link.target });
      out.push({ path: at, words: found.words, lost });
    }
    return out;
  };
}
