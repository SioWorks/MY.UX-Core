import { type PartNotes, usePart, wordsIn } from "@myux/kit";
import { useEffect, useState } from "react";
import { follow, type Library, useLogs } from "./library";
import {
  changed,
  fileAt,
  type ListChange,
  type Named,
  newestSummary,
  notesNamed,
  readFirstOf,
  rewritten,
  summaryName,
  wordsTogether,
} from "./reading";

// WHAT A SESSION'S AI READS BEFORE THE FIRST PROMPT, gathered: the foundation, as the Desk lists
// it; what the series names; its last summary; what only this session needs — each with its words.

/** One file read: its words, or null for a note that is not there. */
export type Read = Named & { words: number | null };
export type Reading = {
  always: Read[];
  /** The series' list itself, read before what it names; null where there is none and none is made. */
  list: Read | null;
  series: Read[];
  last: Read | null;
  own: Read[];
  /** Every word of them. */
  words: number;
  /** Every note of the home, to choose from. */
  notes: string[];
};

/** Everything a session of this series reads, as it will be with these changes; null when the home cannot be asked. */
export async function gather(
  notes: PartNotes,
  library: Library,
  series: string,
  change: ListChange,
  own: readonly string[],
): Promise<Reading | null> {
  const [all, foundation] = await Promise.all([notes.all(), notes.foundation()]);
  if (!all.ok || !foundation.ok) return null;
  const from = readFirstOf(series);
  const read = async (named: Named): Promise<Read> => {
    const path = named.path ?? fileAt(from, named.key);
    const r = path ? await notes.read(path) : null;
    return { ...named, words: r?.ok ? wordsIn(r.value.text) : null };
  };
  const at = (path: string): Named => ({ key: path, path, name: nameAt(path) });
  const summary = newestSummary(series, library.summaries.get(series) ?? []);
  const always = foundation.value
    .filter((f) => f.inside && f.there)
    .map((f) => ({ ...at(f.path), words: f.words }));
  const listed = all.value.includes(from) ? await notes.read(from) : null;
  const text = listed?.ok ? listed.value.text : null;
  // its words as they will be once the log is made, with what was put in and taken out here
  const will = listed && !listed.ok ? null : (rewritten(text, series, change, all.value) ?? text);
  const list = will && { ...at(from), path: listed ? from : null, words: wordsIn(will) };
  const named = changed(text === null ? [] : notesNamed(text, from, all.value), change);
  const [first, last, mine] = await Promise.all([
    Promise.all(named.map(read)),
    summary ? read({ ...at(summary), name: summaryName(summary) }) : null,
    Promise.all(own.map((path) => read(at(path)))),
  ]);
  return {
    always,
    list: list || null,
    series: first,
    last,
    own: mine,
    words: wordsTogether([
      ...always,
      ...(list ? [list] : []),
      ...first,
      ...(last ? [last] : []),
      ...mine,
    ]),
    notes: all.value,
  };
}

const nameAt = (path: string) => (path.split("/").pop() ?? path).replace(/\.md$/i, "");

/** Goes up a moment after anything in the brains changed: what is read of other notes than logs is read again by it. */
function useAgain(): number {
  const { notes } = usePart();
  const [times, setTimes] = useState(0);
  useEffect(() => notes && follow(notes, () => setTimes((n) => n + 1)), [notes]);
  return times;
}

/** What is read first, for a session of this series; looked at again whenever the brains change. Null until first read. */
export function useReading(
  series: string,
  add: readonly string[],
  out: readonly string[],
  own: readonly string[],
): Reading | null {
  const { notes } = usePart();
  const library = useLogs();
  const again = useAgain();
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    void again;
    if (!notes || !library) return;
    let on = true;
    void gather(notes, library, series, { add, out }, own).then((now) => {
      if (on && now) setReading(now);
    });
    return () => {
      on = false;
    };
  }, [notes, library, again, series, add, out, own]);
  return reading;
}

/** The file every AI reads first in this home: AGENTS.md, else CLAUDE.md; null where there is neither. */
export function useRoot(): string | null {
  const { notes } = usePart();
  const again = useAgain();
  const [root, setRoot] = useState<string | null>("AGENTS.md");
  useEffect(() => {
    void again;
    if (!notes) return;
    let on = true;
    void notes.foundation().then((r) => {
      if (!on || !r.ok) return;
      const there = r.value.filter((f) => f.there).map((f) => f.path);
      setRoot(["AGENTS.md", "CLAUDE.md"].find((f) => there.includes(f)) ?? null);
    });
    return () => {
      on = false;
    };
  }, [notes, again]);
  return root;
}

/** The way to the list of what a series' sessions read first, or null where it has none. */
export function useFirst(series: string): string | null {
  const { notes } = usePart();
  const again = useAgain();
  const [there, setThere] = useState(false);
  useEffect(() => {
    void again;
    if (!notes) return;
    let on = true;
    void notes.all().then((all) => {
      if (on) setThere(all.ok && all.value.includes(readFirstOf(series)));
    });
    return () => {
      on = false;
    };
  }, [notes, again, series]);
  return there ? readFirstOf(series) : null;
}
