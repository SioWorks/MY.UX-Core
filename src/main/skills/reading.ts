import { readFile, stat } from "node:fs/promises";
import { filesOf, type Reading, SKILLS, type SkillSet } from "../../shared/skills";
import { NOTE_LIMIT, Refused, textOf, within } from "../disk/guard";

// READ, TO BE SHOWN: a file of one of the person's own skills, or of a plugin. Of a plugin only what was
// named to the window before, never whatever else lies in its folder, and nothing outside it. Only text
// is read, none is run, and none of it is written.

/** The most letters that are shown of one file. */
export const MOST_READ = 200_000;

export async function readAt(folder: string, file: string): Promise<Reading> {
  const full = await within(folder, file);
  const found = await stat(full).catch(() => null);
  if (!found?.isFile()) throw new Refused("missing");
  if (found.size > NOTE_LIMIT) throw new Refused("too-large");
  const text = textOf(await readFile(full)).replace(/^\uFEFF/, "");
  return { text: text.slice(0, MOST_READ), cut: Math.max(0, text.length - MOST_READ) };
}

/** One of the person's own: the file from `skills/`. */
export const readMine = (home: string, file: string): Promise<Reading> =>
  readAt(home, `${SKILLS}/${file}`);

/** One of what came together, which lies in this folder. */
export async function readOf(set: SkillSet, folder: string, file: string): Promise<Reading> {
  if (!filesOf(set).includes(file)) throw new Refused("outside");
  return readAt(folder, file);
}
