import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type News, type NewsFile, OFF } from "../../shared/borrowed";
import { Refused } from "../disk/guard";
import { swapIn } from "../disk/swap";
import { gather, sameParts } from "./borrowed";
import { inPlugin, type Known, type Minded, objectOf, type Placed, serversIn } from "./computer";
import { atOnceIn, type Fetched, hidesIn, licenceOf, lookInto, withCalls } from "./fetched";
import { readAt } from "./reading";
import { filesUnder, PROGRAM } from "./skill";

// WHAT IS NEW in one that is held: the newer state is fetched to a scratch folder, and of it just the
// parts that were taken are put together there as they would lie in `borrowed/`. Those two folders are
// held against each other, so nothing is told of what the person never took. Nothing of the home changes.

/** What a plugin says of itself tells nothing of what it does; its licence does. */
const ABOUT = /^(?:readme|notice|connectors)(?:\.(?:md|txt))?$/i;

/** The files of a folder as they are called there, those switched off by the same names, and where each lies. */
async function lying(folder: string): Promise<Map<string, string>> {
  const all = await filesUnder(folder, { whole: true });
  return new Map(
    all
      .map(
        (file) => [file.startsWith(`${OFF}/`) ? file.slice(OFF.length + 1) : file, file] as const,
      )
      .filter(([name]) => !ABOUT.test(name)),
  );
}
const bytesAt = (folder: string, file: string) => readFile(path.join(folder, ...file.split("/")));

/** The files that are not the same in both, by name, and the connectors that lead elsewhere. */
export async function between(held: string, now: string): Promise<NewsFile[]> {
  const [had, has] = await Promise.all([lying(held), lying(now)]);
  const files = await Promise.all(
    [...new Set([...had.keys(), ...has.keys()])].map(async (file): Promise<NewsFile | null> => {
      const [a, b] = [had.get(file), has.get(file)];
      if (!a) return { file, kind: "added" };
      if (!b) return { file, kind: "deleted" };
      const [x, y] = await Promise.all([bytesAt(held, a), bytesAt(now, b)]);
      return x.equals(y) ? null : { file, kind: "changed" };
    }),
  );
  const servers = async (...at: string[]) =>
    serversIn(await objectOf(path.join(...at, ".mcp.json")));
  const [on, off, new_] = await Promise.all([servers(held), servers(held, OFF), servers(now)]);
  const were = { ...off, ...on };
  const elsewhere = Object.keys(new_).filter(
    (name) => name in were && JSON.stringify(were[name]) !== JSON.stringify(new_[name]),
  );
  return [
    ...files.filter((f): f is NewsFile => f !== null),
    ...elsewhere.map((name): NewsFile => ({ file: `connector:${name}`, kind: "changed" })),
  ].sort((a, b) => a.file.localeCompare(b.file));
}

export type Newer = {
  news: News;
  /** The folder of the newer state with just the parts that were taken, and those parts, as they are called in the repository. */
  folder: string;
  set: Placed;
  /** The whole of the newer state, from which it is taken. */
  whole: Placed;
  parts: string[];
};

/** What a newer state brings to the parts that are held; null when it touches none of them. */
export async function newerOf(
  held: Placed,
  fetched: Fetched,
  mind: Minded,
  account: readonly Known[],
): Promise<Newer | null> {
  const box = held.held?.box ?? "";
  const inside = held.held?.path ?? "";
  const { set: whole } = await lookInto(fetched, inside, mind, account);
  // it holds several by now: which of them was meant nobody can say
  if (!whole) throw new Refused("missing");
  const { parts, gone } = sameParts(held, whole);
  if (!parts.length) throw new Refused("missing");
  const folder = path.join(fetched.aside, "taken");
  await gather(folder, { fetched, path: inside, set: whole }, parts);
  const now = await inPlugin(folder, box, mind, account);
  const set = await withCalls({ ...held, held: undefined, ...now, id: "looked", enabled: true });
  const files = await between(held.folder, folder);
  if (!files.length && !gone.length) return null;
  const only = async (of: (set: Placed) => Promise<string[]>) => {
    const [before, after] = await Promise.all([of(held), of(set)]);
    const had = before.map((f) => f.replace(/^off\//, ""));
    return after.filter((f) => !had.includes(f));
  };
  const [was, is] = await Promise.all([
    licenceOf({ folder: held.folder }, ""),
    licenceOf({ folder }, ""),
  ]);
  const news: News = {
    box,
    commit: fetched.commit,
    // a maker may change one and leave its number: then it tells nobody which is the newer
    version: whole.version === held.version ? null : whole.version,
    files,
    gone: gone.map(
      (p) =>
        p
          .replace(/^connector:/, "")
          .split("/")
          .pop() ?? p,
    ),
    look: {
      licence:
        was.licence.name !== is.licence.name || was.licence.kind !== is.licence.kind
          ? was.licence.name || "No licence"
          : null,
      programs: files
        .filter((f) => f.kind !== "deleted" && PROGRAM.test(f.file))
        .map((f) => f.file),
      hides: await only(hidesIn),
      atOnce: await only(atOnceIn),
    },
  };
  return { news, folder, set, whole, parts };
}

/** A file that is another one now, as it was and as it is; null where there was or is none. */
export async function bothOf(
  held: string,
  { news, folder }: Newer,
  file: string,
): Promise<{ was: string | null; now: string | null }> {
  // only what was told of, and no connector: how one is set up may be the person's own
  const known = news.files.find((f) => f.file === file && !file.startsWith("connector:"));
  if (!known) throw new Refused("outside");
  const text = async (at: string, name: string) => (await readAt(at, name)).text;
  const had = (await lying(held)).get(file);
  return {
    was: known.kind === "added" || !had ? null : await text(held, had),
    now: known.kind === "deleted" ? null : await text(folder, file),
  };
}

/** What nothing was new in: the state that is held, the newest one, and the parts that were taken. */
type Same = [held: string, newest: string, parts: string[]];
/**
 * Where nothing was new, for each that is held, in a file of the program's own place: without it every
 * start would fetch those states again to find the same. What is new is not kept there, for it is told of.
 */
export function keepNothingNew(file: string) {
  let read: Promise<Record<string, unknown>> | null = null;
  let isChanged = false;
  const all = () => {
    read ??= objectOf(file);
    return read;
  };
  return {
    has: async (key: string, same: Same) =>
      JSON.stringify((await all())[key]) === JSON.stringify(same),
    async say(key: string, same: Same): Promise<void> {
      (await all())[key] = same;
      isChanged = true;
    },
    /** Written once all of them were asked for. */
    async keep(): Promise<void> {
      if (!isChanged) return;
      isChanged = false;
      await swapIn(
        `${file}.${randomUUID()}.myux-tmp`,
        file,
        `${JSON.stringify(await all(), null, 2)}\n`,
      );
    },
  };
}

/** Whether a state is later than the one that is held; where nobody noted when that was made, it counts as later. */
export const isLater = (made: string, held: string | undefined): boolean =>
  !held || Number.isNaN(Date.parse(held)) || Date.parse(made) >= Date.parse(held);
