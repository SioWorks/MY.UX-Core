import { type NoteEntry, wordsIn } from "@myux/kit";

// THE LOG READER: what a log is, read from its text and from where it lies — the rules of
// PROMPT LOGS.md and nothing more. A log lies in a folder named "Prompt Logs"; its
// series is the folder holding that one, with its summaries in "Summaries" beside it; a turn
// is "## Prompt N:" and "### Answer N:", and a heading inside a code fence is not a turn.
// Pure, so the page, the tile and the checks all read a log the same way.

export const LOGS_FOLDER = "Prompt Logs";
export const SUMMARIES_FOLDER = "Summaries";
export const ARCHIVE_FOLDER = "Archive";

/** One turn: its number, the prompt and the answer as written — "" for an empty slot — and the lines of its two headings in the file, counted from 1. */
export type Turn = {
  n: number;
  prompt: string;
  answer: string;
  promptLine: number | null;
  answerLine: number | null;
};
/** The words in a turn's prompt and in its answer. */
export type Words = [prompt: number, answer: number];
/** What was said in a turn, in short: the question in one line, the answer's beginning as it is written. */
export type Said = {
  n: number;
  /** Its place among the log's slots, from 0. */
  slot: number;
  /** The line its prompt, or its answer, stands under. */
  line: number;
  ask: string;
  tell: string;
};
/** A log's front matter: its lines of `key: value`. */
export type Front = Record<string, string>;
export type Parsed = { front: Front; turns: Turn[] };

/** A log as the list shows it: where it lies, what its front matter says, and its shape. */
export type LogInfo = {
  path: string;
  brain: string;
  /** The series' folder, home-relative: "brains/Sessions/Book". */
  series: string;
  seriesName: string;
  /** In a brain's Archive/. */
  archived: boolean;
  session: string | null;
  /** The number after the series: 4 for Book.4. */
  number: number | null;
  /** As written: DD.MM.YYYY. */
  date: string | null;
  title: string;
  model: string | null;
  finished: boolean;
  /** Its front matter says finished or ongoing; else its summary decides. */
  stated: boolean;
  /** Every slot's words, in order. */
  words: Words[];
  /** The turns with anything written, in order. */
  said: Said[];
  /** How many they are. */
  filled: number;
  changed: number;
};

const PROMPT = /^## Prompt (\d+):(.*)$/;
const ANSWER = /^### Answer (\d+):(.*)$/;
/** What stands beside a turn's heading, on its own line; null for a line that is no such heading. */
export const besideHeading = (line: string): string | null =>
  (PROMPT.exec(line) ?? ANSWER.exec(line))?.[2]?.trim() ?? null;
/** A code block's fence. Backticks closed on their own line are a word in code, and open nothing. */
const FENCE = /^ {0,3}(`{3,}(?!.*`)|~{3,})/;

/** The front matter, the text after it, and how many lines it took. */
export function frontOf(text: string): { front: Front; rest: string; skipped: number } {
  const lines = text.split("\n");
  if (lines[0]?.trim() !== "---") return { front: {}, rest: text, skipped: 0 };
  const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
  if (end < 0) return { front: {}, rest: text, skipped: 0 };
  const front: Front = {};
  for (const line of lines.slice(1, end)) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (m?.[1]) front[m[1]] = (m[2] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return { front, rest: lines.slice(end + 1).join("\n"), skipped: end + 1 };
}

/** The texts read last, and what was read in them: a page draws one log in many places at every key press. */
const known: [text: string, parsed: Parsed][] = [];
const KNOWN = 4;

/** A log's front matter and its turns, in the order of their numbers. What is given is shared, and never changed. */
export function parseLog(source: string): Parsed {
  const had = known.find(([text]) => text === source);
  if (had) return had[1];
  const parsed = read(source);
  known.unshift([source, parsed]);
  known.splice(KNOWN);
  return parsed;
}

function read(source: string): Parsed {
  // a return alone ends no line, here as everywhere: a program's progress, pasted, is full of them
  const { front, rest, skipped } = frontOf(source.replace(/\r\n/g, "\n"));
  const turns = new Map<number, Turn>();
  const turn = (n: number): Turn => {
    let t = turns.get(n);
    if (!t) {
      t = { n, prompt: "", answer: "", promptLine: null, answerLine: null };
      turns.set(n, t);
    }
    return t;
  };
  let open: { n: number; part: "prompt" | "answer"; lines: string[] } | null = null;
  const close = () => {
    if (!open) return;
    // a heading there twice hides nothing: what stands under both is read
    const t = turn(open.n);
    t[open.part] = [t[open.part], trimBlank(open.lines)].filter(Boolean).join("\n\n");
  };
  let fence: string | null = null;
  for (const [i, line] of rest.split("\n").entries()) {
    const f = FENCE.exec(line)?.[1];
    if (f) {
      if (fence === null) fence = f;
      else if (f[0] === fence[0] && f.length >= fence.length && line.trim() === f) fence = null;
    }
    const heading = fence === null ? (PROMPT.exec(line) ?? ANSWER.exec(line)) : null;
    if (heading) {
      close();
      const n = Number(heading[1]);
      const after = heading[2]?.trim();
      const part = line.startsWith("## P") ? "prompt" : "answer";
      open = { n, part, lines: after ? [after] : [] };
      turn(n)[part === "prompt" ? "promptLine" : "answerLine"] ??= skipped + i + 1;
    } else open?.lines.push(line);
  }
  close();
  return { front, turns: [...turns.values()].sort((a, b) => a.n - b.n) };
}

/** The lines joined, the blank ones before and after them taken off. */
export function trimBlank(lines: string[]): string {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start]?.trim()) start++;
  while (end > start && !lines[end - 1]?.trim()) end--;
  return lines.slice(start, end).join("\n");
}

/** A count as it is written everywhere: 1,568. */
export const figure = (n: number): string => n.toLocaleString("en-US");

export const written = (t: Turn): boolean => t.prompt !== "" || t.answer !== "";

/** The last turn with anything written; 0 for a log not begun. */
export const lastWritten = (turns: Turn[]): number =>
  turns.reduce((last, t) => (written(t) ? t.n : last), 0);

const nameOfPath = (path: string): string => path.split("/").pop() ?? path;
const parentOf = (path: string): string => path.slice(0, path.lastIndexOf("/"));

/** Whether a note is a log: its folder is a "Prompt Logs". */
export const isLog = (path: string): boolean => nameOfPath(parentOf(path)) === LOGS_FOLDER;

/** The series a log lies in: the folder that holds its "Prompt Logs". */
export const seriesOf = (log: string): string => parentOf(parentOf(log));

/** Whether a log was put away: its series lies in an "Archive". */
export const isArchived = (log: string): boolean =>
  seriesOf(log).split("/").slice(2, -1).includes(ARCHIVE_FOLDER);

/** The notes that are logs. */
export function logEntries(entries: NoteEntry[]): NoteEntry[] {
  return entries.filter((e) => e.kind === "note" && isLog(e.path));
}

/** The names of the summaries beside each series: series folder → file names. */
export function summariesOf(entries: NoteEntry[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const e of entries) {
    if (e.kind !== "note" || nameOfPath(parentOf(e.path)) !== SUMMARIES_FOLDER) continue;
    const series = parentOf(parentOf(e.path));
    found.set(series, [...(found.get(series) ?? []), nameOfPath(e.path)]);
  }
  return found;
}

/** From a log's file name, `<SERIES>.<N> - Prompt Log - DD.MM.YYYY -- <Title>.md`, what it holds. */
function fromName(path: string): { session?: string; date?: string; title?: string } {
  const m = /^(.+?) - Prompt Log - (\d{2}\.\d{2}\.\d{4})(?: -- (.+))?\.md$/i.exec(nameOfPath(path));
  if (!m) return {};
  return { session: m[1], date: m[2], title: m[3] };
}

/** Whether two paths are one log: the same session in the same folder. An AI gives a new log its title, and with it a new name. */
export function sameLog(was: string, now: string): boolean {
  const session = fromName(was).session;
  return (
    isLog(was) &&
    parentOf(was) === parentOf(now) &&
    session !== undefined &&
    session === fromName(now).session
  );
}

/** What stays a log's while its title, and with it its file's name, changes: its folder and its session. */
export const logKey = (path: string): string =>
  `${parentOf(path)}/${fromName(path).session ?? nameOfPath(path)}`;

/** How much of a question is kept, and of an answer at least, in letters. */
const ASK = 200;
const TELL = 360;

/** An answer's first paragraphs, whole ones, until there is enough of them. */
export function beginning(answer: string): string {
  let out = "";
  for (const part of answer.split(/\n\s*\n/)) {
    if (out.length >= TELL) break;
    out = out ? `${out}\n\n${part}` : part;
  }
  return out;
}

export const saidIn = (turns: readonly Turn[]): Said[] =>
  turns.flatMap((t, slot) =>
    written(t)
      ? [
          {
            n: t.n,
            slot,
            line: t.promptLine ?? t.answerLine ?? 1,
            ask: t.prompt.replace(/\s+/g, " ").trim().slice(0, ASK),
            tell: beginning(t.answer),
          },
        ]
      : [],
  );

/** What a log's turns hold, counted once for each reading of it. */
const shapes = new WeakMap<Parsed, Pick<LogInfo, "words" | "said" | "filled">>();
function shapeOf(parsed: Parsed): Pick<LogInfo, "words" | "said" | "filled"> {
  const had = shapes.get(parsed);
  if (had) return had;
  const { turns } = parsed;
  const shape = {
    words: turns.map((t): Words => [wordsIn(t.prompt), wordsIn(t.answer)]),
    said: saidIn(turns),
    filled: turns.filter(written).length,
  };
  shapes.set(parsed, shape);
  return shape;
}

/**
 * A log's place and state: its series, its words, finished or not. Finished, in this order:
 * the log says so (`state: finished` or `state: ongoing`), else a summary of its session
 * lies in the series' Summaries.
 */
export function infoOf(entry: NoteEntry, parsed: Parsed, summaries: string[]): LogInfo {
  const { front } = parsed;
  const named = fromName(entry.path);
  const segments = entry.path.split("/");
  const series = seriesOf(entry.path);
  const session = front.session || named.session || null;
  const number = session ? Number(/\.(\d+)$/.exec(session)?.[1] ?? Number.NaN) : Number.NaN;
  const state = front.state?.toLowerCase();
  const stated = state === "finished" || state === "ongoing";
  const finished = stated ? state === "finished" : summarised(session, summaries);
  return {
    path: entry.path,
    brain: segments[1] ?? "",
    series,
    seriesName: nameOfPath(series),
    archived: isArchived(entry.path),
    session,
    number: Number.isFinite(number) ? number : null,
    date: front.date || named.date || null,
    title: front.title || named.title || nameOfPath(entry.path).replace(/\.md$/i, ""),
    model: front.model || null,
    finished,
    stated,
    ...shapeOf(parsed),
    changed: entry.changed ?? 0,
  };
}

/** A summary of the session lies among the series' summaries: `<session> - Summary - …`. */
export const summarised = (session: string | null, summaries: string[]): boolean =>
  session !== null && summaries.some((s) => s.startsWith(`${session} - Summary - `));

/** Whether a log is finished, as it is known now; null while the summaries were not looked at and the log itself does not say. */
export const finishedNow = (
  info: Pick<LogInfo, "stated" | "finished" | "session" | "series">,
  summaries: ReadonlyMap<string, string[]> | undefined,
): boolean | null =>
  info.stated
    ? info.finished
    : summaries
      ? summarised(info.session, summaries.get(info.series) ?? [])
      : null;

/** A day as the logs write it: DD.MM.YYYY. */
export function dotted(day: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(day.getDate())}.${two(day.getMonth() + 1)}.${day.getFullYear()}`;
}

/** DD.MM.YYYY as a number that sorts: 20261220. */
export const dayOf = (date: string | null): number => {
  const m = date ? /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(date) : null;
  return m ? Number(`${m[3]}${m[2]}${m[1]}`) : 0;
};

/** Newest first: the higher number, then the later day, then the later change. */
export const newestFirst = (a: LogInfo, b: LogInfo): number =>
  (b.number ?? -1) - (a.number ?? -1) || dayOf(b.date) - dayOf(a.date) || b.changed - a.changed;

export type Series = { path: string; name: string; archived: boolean; logs: LogInfo[] };
export type BrainLogs = { brain: string; series: Series[] };

/** The logs by brain, then series — A to Z, the archived after — each series newest first. */
export function shelve(logs: LogInfo[]): BrainLogs[] {
  const brains = new Map<string, Map<string, Series>>();
  for (const log of logs) {
    const series = brains.get(log.brain) ?? new Map<string, Series>();
    brains.set(log.brain, series);
    const s = series.get(log.series) ?? {
      path: log.series,
      name: log.seriesName,
      archived: log.archived,
      logs: [],
    };
    s.logs.push(log);
    series.set(log.series, s);
  }
  return [...brains.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([brain, series]) => ({
      brain,
      series: [...series.values()]
        .map((s) => ({ ...s, logs: [...s.logs].sort(newestFirst) }))
        .sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name)),
    }));
}

/** The logs still being worked in, the newest day first: none that was put away. */
export const ongoingOf = (logs: LogInfo[]): LogInfo[] =>
  logs
    .filter((l) => !l.finished && !l.archived)
    .sort((a, b) => dayOf(b.date) - dayOf(a.date) || newestFirst(a, b));
