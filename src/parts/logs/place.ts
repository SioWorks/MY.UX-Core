import { useSyncExternalStore } from "react";

// WHAT THE LOGS' PIECES SHARE while they stand apart in the Desk — the page in the middle, the
// turns beside it, New log above the tree: which turns are on screen, the way to one of them,
// the logs not made yet, and the log made last. Only what was written for a new log is kept on
// this computer, until the log is made: the rest goes with the window.

type Heard = () => void;

/** One value several pieces read, and hear when it changes. */
function shared<T>(first: T) {
  let value = first;
  const heard = new Set<Heard>();
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      for (const tell of heard) tell();
    },
    use: () =>
      useSyncExternalStore(
        (tell) => {
          heard.add(tell);
          return () => heard.delete(tell);
        },
        () => value,
      ),
  };
}

/** The turns on screen. */
export const seen = shared<ReadonlySet<number>>(new Set());

/** The page's way to a turn, while a log is shown as a log. */
export const way = shared<{ go: (n: number) => void } | null>(null);

const FOLDED = "myux.logs.turns-folded";
/** Whether the list of turns is folded away: how this computer shows logs. */
export const folded = shared(
  typeof localStorage !== "undefined" && localStorage.getItem(FOLDED) === "true",
);
export function foldTurns(to: boolean): void {
  localStorage.setItem(FOLDED, String(to));
  folded.set(to);
}

/** What was typed into a log's box and not taken into the log, by the log's folder, its session and the turn: it stands when the log is opened again, under a new title too. */
export const notTaken = new Map<string, string>();

/** A new log before it is made. */
export type Draft = {
  /** The home, by its key. */
  home: string;
  /** The brain a new series goes into. */
  brain: string;
  /** The series' folder, home-relative; null for a new series. */
  series: string | null;
  /** A new series' name. */
  name: string;
  /** A new series' letters as the person gave them; null while its name gives them. */
  letters: string | null;
  model: string;
  prompt: string;
  /** What its series reads first, changed here: written with the log. */
  add: readonly string[];
  out: readonly string[];
  /** The notes only this session reads first. */
  reads: readonly string[];
  /** Something was written or chosen in it: it stands until its log is made, or it is let go. */
  touched: boolean;
  busy: boolean;
  refused: string | null;
};

/** The draft on the page. */
const onPage = shared<Draft | null>(null);

/** The drafts written in, one for each brain, as this computer keeps them. */
const KEPT = "myux.logs.drafts";
const keyOf = (home: string, brain: string) => `${home}/${brain}`;
const texts = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
const isDraft = (v: unknown): v is Draft => {
  const d = v as Partial<Draft> | null;
  return (
    [d?.home, d?.brain, d?.name, d?.model, d?.prompt].every((x) => typeof x === "string") &&
    [d?.series, d?.letters].every((x) => x === null || typeof x === "string") &&
    [d?.add, d?.out, d?.reads].every(texts)
  );
};
function readKept(): Map<string, Draft> {
  try {
    const all = Object.entries(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as object);
    return new Map(all.filter((e): e is [string, Draft] => isDraft(e[1])));
  } catch {
    return new Map();
  }
}
const drafts = readKept();
function keep(key: string, now: Draft | null): void {
  if (now) drafts.set(key, now);
  else drafts.delete(key);
  try {
    localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(drafts)));
  } catch {
    // no room for it on this computer: it stands as long as MY.UX is open
  }
}

export const draft = {
  get: onPage.get,
  use: onPage.use,
  /** Puts a draft on the page. */
  set: onPage.set,
  /** The draft written for this brain and not made yet. */
  of: (home: string, brain: string): Draft | null => {
    const had = drafts.get(keyOf(home, brain));
    return had ? { ...had, busy: false, refused: null } : null;
  },
  /** Lets go of this draft; whether it was the one on the page. */
  drop(of: Draft): boolean {
    keep(keyOf(of.home, of.brain), null);
    const shown = isShown(of);
    if (shown) onPage.set(null);
    return shown;
  },
};

/** Whether the draft on the page is this one: another brain's may stand there by now. */
function isShown(of: Draft): boolean {
  const now = onPage.get();
  return now !== null && now.home === of.home && now.brain === of.brain;
}

/** What the person writes or chooses in the draft on the page; nothing while it is being made. */
export function changeDraft(change: Partial<Draft>): void {
  const was = onPage.get();
  if (!was || was.busy) return;
  const now = { ...was, ...change, touched: true };
  onPage.set(now);
  keep(keyOf(now.home, now.brain), now);
}
/** How this draft's making stands, said on its own page. */
export function tellDraft(of: Draft, change: Pick<Draft, "busy" | "refused">): void {
  const now = onPage.get();
  if (now && isShown(of)) onPage.set({ ...now, ...change });
}

/** The log made last here, and its model: its page offers the AI's opening line, and says what else could not be written. */
export const made = shared<{ path: string; model: string; said: string | null } | null>(null);
