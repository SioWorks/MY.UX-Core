import { readFile, stat } from "node:fs/promises";
import { careNote, WANTED_NOTE, type Wanted, wantedIn } from "../../shared/borrowed";
import { skillNameOf } from "../../shared/skills";
import { NOTE_LIMIT, textOf, within } from "../disk/guard";
import type { Placed } from "./computer";

// THOSE THAT ARE WANTED: a note in the home, `brains/Toolbox/WANTED.md`, lists them by their links. The
// person writes on it, or their AI does when it is told of a skill in a chat. MY.UX reads it and never
// writes there: what is here by now is simply not waiting any more.

const isNote = async (home: string, note: string) => {
  const full = await within(home, note).catch(() => null);
  return Boolean(full && (await stat(full).catch(() => null))?.isFile());
};

export async function wantedOf(
  home: string,
  borrowed: readonly Pick<Placed, "held">[],
): Promise<Wanted[]> {
  const full = await within(home, WANTED_NOTE).catch(() => null);
  const found = full ? await stat(full).catch(() => null) : null;
  if (!full || !found?.isFile() || found.size > NOTE_LIMIT) return [];
  let text: string;
  try {
    text = textOf(await readFile(full));
  } catch {
    return [];
  }
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const waiting = wantedIn(text).filter(
    ({ from, path }) =>
      // one that names only the repository is served by whatever was taken of it
      !borrowed.some(({ held }) => same(held?.from ?? "", from) && (!path || held?.path === path)),
  );
  return Promise.all(
    waiting.map(async ({ link, name, why }) => {
      const note = careNote(skillNameOf(name));
      return { link, name, why, note: (await isNote(home, note)) ? note : null };
    }),
  );
}
