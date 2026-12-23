import { type NoteEntry, type PartNotes, usePart } from "@myux/kit";
import { useSyncExternalStore } from "react";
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

type Kept = { changed: number; info: LogInfo };

async function look(notes: PartNotes, kept: Map<string, Kept>): Promise<Library | null> {
  const brains = await notes.brains.list();
  if (!brains.ok) return null;
  const entries: NoteEntry[] = [];
  for (const brain of brains.value) {
    const listed = await notes.list(brain);
    if (listed.ok) entries.push(...listed.value);
  }
  const summaries = summariesOf(entries);
  const logs: LogInfo[] = [];
  const seen = new Set<string>();
  for (const entry of logEntries(entries)) {
    seen.add(entry.path);
    const before = kept.get(entry.path);
    const near = summaries.get(entry.path.split("/").slice(0, -2).join("/")) ?? [];
    if (before && before.changed === entry.changed) {
      // its text is as it was; a summary written beside it since may finish it
      const { info } = before;
      logs.push(info.stated ? info : { ...info, finished: summarised(info.session, near) });
      continue;
    }
    const read = await notes.read(entry.path);
    if (!read.ok) continue;
    const info = infoOf(entry, parseLog(read.value.text), near);
    kept.set(entry.path, { changed: entry.changed ?? 0, info });
    logs.push(info);
  }
  for (const path of kept.keys()) if (!seen.has(path)) kept.delete(path);
  const rules = entries.find(
    (e) => e.kind === "note" && e.path.split("/").length === 3 && e.path.endsWith(`/${RULES}`),
  );
  return {
    brains: shelve(logs),
    ongoing: ongoingOf(logs),
    logs,
    rules: rules?.path ?? null,
    summaries,
  };
}

/** One look at the home's logs, shared by all that show them; it follows the disk while anything does. */
type Shelf = { library: Library | null; subscribe: (heard: () => void) => () => void };
const shelves = new WeakMap<PartNotes, Shelf>();

function shelfOf(notes: PartNotes): Shelf {
  const there = shelves.get(notes);
  if (there) return there;
  const kept = new Map<string, Kept>();
  const heard = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop: (() => void) | undefined;
  /** Looks asked for; an earlier look that ends after a later one is let go. */
  let asked = 0;
  const refresh = async () => {
    const mine = ++asked;
    const library = await look(notes, kept);
    if (!library || mine !== asked) return;
    shelf.library = library;
    for (const tell of heard) tell();
  };
  const shelf: Shelf = {
    library: null,
    subscribe(tell) {
      heard.add(tell);
      if (heard.size === 1) {
        void refresh();
        stop = notes.onChange(() => {
          clearTimeout(timer);
          timer = setTimeout(refresh, 250);
        });
      }
      return () => {
        heard.delete(tell);
        if (heard.size) return;
        stop?.();
        clearTimeout(timer);
      };
    },
  };
  shelves.set(notes, shelf);
  return shelf;
}

const never = () => () => undefined;

/** The home's logs, looked at again whenever the brains change. Null until first read. */
export function useLogs(): Library | null {
  const { notes } = usePart();
  const shelf = notes ? shelfOf(notes) : null;
  return useSyncExternalStore(shelf?.subscribe ?? never, () => shelf?.library ?? null);
}
