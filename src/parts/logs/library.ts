import {
  type NoteEntry,
  type PartNotes,
  type SharedLook,
  shareLook,
  usePart,
  useShared,
} from "@myux/kit";
import {
  type BrainLogs,
  infoOf,
  type LogInfo,
  logEntries,
  ongoingOf,
  parseLog,
  shelve,
  summariesOf,
  summarised,
} from "./read";
import { RULES } from "./rules";

// THE LOGS OF THE HOME, kept up to date as the disk changes: every brain looked through for its
// logs, each log read for its front matter and its shape. A log is read again only when it
// changed on disk; a change anywhere in the brains looks again after a moment's quiet, so an
// AI writing a log shows on the page as it writes. Only read: nothing here writes a file.

export type Library = {
  brains: BrainLogs[];
  ongoing: LogInfo[];
  logs: LogInfo[];
  /** The rules for logs, at the top of the brain that holds them. */
  rules: string | null;
  /** The names of the summaries of each series, by its folder. */
  summaries: Map<string, string[]>;
};

/** A log as it was read, and when it had changed then; null for one that could not be read. */
type Kept = { changed: number | null; info: LogInfo };
/** What was read of the logs, by their paths, and what was made of it last. */
export type Known = { logs: Map<string, Kept>; last: Library | null };

/** How many logs are read at a time. */
const AT_ONCE = 8;

const seriesFolder = (log: string) => log.split("/").slice(0, -2).join("/");
const sameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const sameLibrary = (a: Library, b: Library) =>
  a.rules === b.rules &&
  sameList(a.logs, b.logs) &&
  a.summaries.size === b.summaries.size &&
  [...a.summaries].every(([series, names]) => sameList(names, b.summaries.get(series) ?? []));

/** The logs as they stand now: the same library as before, where nothing about them changed. */
export async function look(notes: PartNotes, known: Known): Promise<Library | null> {
  const brains = await notes.brains.list();
  if (!brains.ok) return null;
  const entries: NoteEntry[] = [];
  for (const brain of brains.value) {
    const listed = await notes.list(brain);
    if (listed.ok) entries.push(...listed.value);
  }
  const summaries = summariesOf(entries);
  const there = logEntries(entries);

  async function infoNow(entry: NoteEntry): Promise<LogInfo | null> {
    const near = summaries.get(seriesFolder(entry.path)) ?? [];
    const before = known.logs.get(entry.path);
    /** As it was read before; a summary written beside it since may finish it. */
    const asBefore = (kept: Kept): LogInfo => {
      const { info } = kept;
      const finished = info.stated ? info.finished : summarised(info.session, near);
      if (finished !== info.finished) kept.info = { ...info, finished };
      return kept.info;
    };
    if (before && before.changed === entry.changed) return asBefore(before);
    const read = await notes.read(entry.path);
    if (read.ok) {
      const info = infoOf(entry, parseLog(read.value.text), near);
      known.logs.set(entry.path, { changed: entry.changed ?? 0, info });
      return info;
    }
    if (read.reason === "missing") return null;
    // not to be read now, or never: it stands as it was, or by its name, so that its number is not given again
    if (before) return asBefore(before);
    const info = infoOf(entry, { front: {}, turns: [] }, near);
    known.logs.set(entry.path, { changed: null, info });
    return info;
  }
  const infos: (LogInfo | null)[] = [];
  let at = 0;
  const next = async (): Promise<void> => {
    for (let i = at++; i < there.length; i = at++) {
      const entry = there[i];
      infos[i] = entry ? await infoNow(entry) : null;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
  const logs = infos.filter((info) => info !== null);

  const paths = new Set(there.map((e) => e.path));
  for (const path of known.logs.keys()) if (!paths.has(path)) known.logs.delete(path);
  const rules = entries.find(
    (e) => e.kind === "note" && e.path.split("/").length === 3 && e.path.endsWith(`/${RULES}`),
  );
  const now: Library = {
    brains: shelve(logs),
    ongoing: ongoingOf(logs),
    logs,
    rules: rules?.path ?? null,
    summaries,
  };
  if (!known.last || !sameLibrary(known.last, now)) known.last = now;
  return known.last;
}

/** Asks again a moment after the brains changed: an AI writes in many small steps. */
export function follow(notes: PartNotes, again: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = notes.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(again, 250);
  });
  return () => {
    stop();
    clearTimeout(timer);
  };
}

/** One look at the home's logs, shared by all that show them; it follows the disk while anything does. */
const shelves = new WeakMap<PartNotes, SharedLook<Library>>();

function shelfOf(notes: PartNotes): SharedLook<Library> {
  const there = shelves.get(notes);
  if (there) return there;
  const known: Known = { logs: new Map(), last: null };
  const shelf = shareLook(
    () => look(notes, known),
    (again) => follow(notes, again),
  );
  shelves.set(notes, shelf);
  return shelf;
}

/** The home's logs, looked at again whenever the brains change. Null until first read. */
export function useLogs(): Library | null {
  const { notes } = usePart();
  return useShared(notes ? shelfOf(notes) : null);
}
