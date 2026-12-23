import { type PartNotes, usePart } from "@myux/kit";
import { useEffect, useState } from "react";
import { type Library, useLogs } from "./library";
import { wordsIn } from "./read";
import {
  changed,
  type ListChange,
  type Named,
  newestSummary,
  notesNamed,
  readFirstOf,
  summaryName,
} from "./reading";

// WHAT A SESSION'S AI READS BEFORE THE FIRST PROMPT, gathered: the foundation, as the Desk lists
// it; what the series names; its last summary; what only this session needs — each with its words.

/** One file read: its words, or null for a note that is not there. */
export type Read = Named & { words: number | null };
export type Reading = {
  always: Read[];
  series: Read[];
  last: Read | null;
  own: Read[];
  /** Every word of them. */
  words: number;
  /** Every note of the home, to choose from. */
  notes: string[];
};

/** The notes a series reads first, as its file names them; none where there is no file. */
export async function firstOf(
  notes: PartNotes,
  series: string,
  all: readonly string[],
): Promise<Named[]> {
  const path = readFirstOf(series);
  const read = all.includes(path) ? await notes.read(path) : null;
  return read?.ok ? notesNamed(read.value.text, path, all) : [];
}

async function gather(
  notes: PartNotes,
  library: Library,
  series: string,
  change: ListChange,
  own: readonly string[],
): Promise<Reading | null> {
  const [all, foundation] = await Promise.all([notes.all(), notes.foundation()]);
  if (!all.ok || !foundation.ok) return null;
  const read = async (named: Named): Promise<Read> => {
    const r = named.path ? await notes.read(named.path) : null;
    return { ...named, words: r?.ok ? wordsIn(r.value.text) : null };
  };
  const at = (path: string): Named => ({ key: path, path, name: nameAt(path) });
  const summary = newestSummary(series, library.summaries.get(series) ?? []);
  const always = foundation.value
    .filter((f) => f.inside && f.there)
    .map((f) => ({ ...at(f.path), words: f.words }));
  const named = changed(await firstOf(notes, series, all.value), change);
  const [first, last, mine] = await Promise.all([
    Promise.all(named.map(read)),
    summary ? read({ ...at(summary), name: summaryName(summary) }) : null,
    Promise.all(own.map((path) => read(at(path)))),
  ]);
  const every = [...always, ...first, ...(last ? [last] : []), ...mine];
  return {
    always,
    series: first,
    last,
    own: mine,
    words: every.reduce((n, r) => n + (r.words ?? 0), 0),
    notes: all.value,
  };
}

const nameAt = (path: string) => (path.split("/").pop() ?? path).replace(/\.md$/i, "");

/** What is read first, for a session of this series; looked at again whenever the brains change. Null until first read. */
export function useReading(
  series: string,
  add: readonly string[],
  out: readonly string[],
  own: readonly string[],
): Reading | null {
  const { notes } = usePart();
  const library = useLogs();
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    if (!notes || !library) return;
    let on = true;
    void gather(notes, library, series, { add, out }, own).then((now) => {
      if (on && now) setReading(now);
    });
    return () => {
      on = false;
    };
  }, [notes, library, series, add, out, own]);
  return reading;
}

/** The file every AI reads first in this home: AGENTS.md, else CLAUDE.md; null where there is neither. */
export function useRoot(): string | null {
  const { notes } = usePart();
  const library = useLogs();
  const [root, setRoot] = useState<string | null>("AGENTS.md");
  useEffect(() => {
    if (!notes || !library) return;
    let on = true;
    void notes.foundation().then((r) => {
      if (!on || !r.ok) return;
      const there = r.value.filter((f) => f.there).map((f) => f.path);
      setRoot(["AGENTS.md", "CLAUDE.md"].find((f) => there.includes(f)) ?? null);
    });
    return () => {
      on = false;
    };
  }, [notes, library]);
  return root;
}

/** Whether a series has notes its sessions read first: the way to its list, or null. */
export function useFirst(series: string): string | null {
  const { notes } = usePart();
  const library = useLogs();
  const [there, setThere] = useState(false);
  useEffect(() => {
    if (!notes || !library) return;
    let on = true;
    void notes.all().then(async (all) => {
      const named = all.ok ? await firstOf(notes, series, all.value) : [];
      if (on) setThere(named.some((n) => n.path !== null));
    });
    return () => {
      on = false;
    };
  }, [notes, library, series]);
  return there ? readFirstOf(series) : null;
}
