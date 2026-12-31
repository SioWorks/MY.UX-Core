import { dotted, LOGS_FOLDER, type LogInfo, parseLog, trimBlank } from "./read";
import { readLine } from "./reading";

// A NEW LOG, by the rules a home holds — `PROMPT LOGS.md`, nothing invented. Pure: the page plans with
// it and shows the whole plan before anything is written; the checks test it.
//
//   - The series belongs to its folder: the letters of the newest log already in it; a folder
//     with none takes the letters the person gives it, else the initials of its own name —
//     "Garden Notes" is G.N — a name of one word in capitals is kept whole — LAB — and a last
//     word "Log" is not counted — "LAB Log" is LAB.
//   - No two series of the home have the same letters, the archived among them: initials another
//     series has grow by the first word's next letter; letters given that are taken are refused.
//   - The number is one past the highest the series has reached; numbering never restarts.
//   - The first prompt stands in the first slot exactly as written.
//   - The title is the prompt's first six words, until the AI gives the title and renames
//     the file, as the rules say.
//   - Forty slots to start.

export const SLOTS = 40;
/** How many of the prompt's words make the name until the AI gives the title. */
const FIRST_WORDS = 6;
/** The longest such name: what follows it still fits into a file's name. */
const NAME_LIMIT = 60;

/** A session's letters: "G.N" of "G.N.3". */
const lettersIn = (session: string | null): string => session?.replace(/\.\d+$/, "") ?? "";

/** "Garden Notes" → "G.N", "Book" → "B", "LAB" → "LAB", "LAB Log" → "LAB"; the first word with this many letters: "BO". */
export function initials(name: string, first = 1): string {
  const whole = name.normalize("NFC");
  const own = whole.replace(/\s+Log$/i, "").trim() || whole;
  if (/^\p{Lu}[\p{Lu}\p{N}]+$/u.test(own)) return own;
  return own
    .split(/[\s_-]+/)
    .map((word) => word.match(/[\p{L}\p{N}]/gu) ?? [])
    .filter((letters) => letters.length > 0)
    .map((letters, i) =>
      letters
        .slice(0, i === 0 ? first : 1)
        .join("")
        .toUpperCase(),
    )
    .join(".");
}

/** The letters in use, written small, and the series each stands for. */
export type Taken = ReadonlyMap<string, string>;

/** Every series' letters, the archived ones' too: a log outside is still called by them. */
export function takenBy(logs: readonly LogInfo[]): Taken {
  const taken = new Map<string, string>();
  for (const l of logs) {
    const letters = lettersIn(l.session).toLowerCase();
    if (letters && !taken.has(letters)) taken.set(letters, l.seriesName);
  }
  return taken;
}

/** The letters the series' logs have, its newest log's; null for a series with none. */
export function lettersOf(logs: readonly LogInfo[]): string | null {
  const newest = logs
    .filter((l) => l.session)
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0) || b.changed - a.changed)[0];
  return lettersIn(newest?.session ?? null) || null;
}

/** A new series' letters, until the person gives it others: its name's initials, the first word longer while another series has them. */
export function freeLetters(name: string, taken: Taken): string {
  const own = initials(name);
  for (let first = 1, now = own; ; first++) {
    if (!taken.has(now.toLowerCase())) return now;
    const longer = initials(name, first + 1);
    if (longer === now) return own; // the whole word is taken too: the person chooses
    now = longer;
  }
}

/** Letters as the person gave them, a dot or a space at either end not meant. */
export const tidied = (letters: string): string => letters.trim().replace(/^[.\s]+|[.\s]+$/g, "");

/** Why a new series cannot have these letters, in words; null when it can. */
export function lettersRefused(letters: string, taken: Taken): string | null {
  if (!letters) return "The series needs its own letters.";
  if (!/^[\p{L}\p{M}\p{N}]+(?:[.-][\p{L}\p{M}\p{N}]+)*$/u.test(letters))
    return "Use letters and numbers, with a dot between them if you like.";
  const other = taken.get(letters.toLowerCase());
  return other === undefined
    ? null
    : `${letters} is already taken by the series ${other}. Choose other letters.`;
}

/** One past the highest number the series has reached, by its logs and by its summaries' names: a log may be gone and its summary still there. One past how many there are when none says. */
export function nextNumber(
  code: string,
  logs: LogInfo[],
  summaries: readonly string[] = [],
): number {
  const mine = logs.filter((l) => lettersIn(l.session) === code);
  const told = summaries.map((name) => name.split(" - Summary - ")[0] ?? "");
  const highest = Math.max(
    0,
    ...mine.map((l) => l.number ?? 0),
    ...told.filter((s) => lettersIn(s) === code).map((s) => Number(/\.(\d+)$/.exec(s)?.[1] ?? 0)),
  );
  return highest > 0 ? highest + 1 : mine.length + 1;
}

/** The prompt's first six words, every mark taken out: a name every system can hold. */
export function provisional(prompt: string): string {
  const words = prompt
    // a letter's own signs belong to it: without them a word falls apart in many scripts
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, " ")
    .split(/\s+/)
    // a word is one with a letter or a figure in it: a list's dash is not
    .filter((w) => /[\p{L}\p{N}]/u.test(w))
    .slice(0, FIRST_WORDS);
  return [...words.join(" ")].slice(0, NAME_LIMIT).join("").trim() || "Untitled";
}

export type LogPlan = {
  code: string;
  session: string;
  date: string;
  title: string;
  /** Home-relative: "brains/Sessions/Book/Prompt Logs/Book.5 - Prompt Log - 22.12.2026 -- … .md". */
  path: string;
  text: string;
};

/** The prompt as its slot holds it: as written, the empty lines around it left out. */
const inSlot = (prompt: string) => trimBlank(prompt.replace(/\r\n?/g, "\n").split("\n"));

/** Whether a new log, read back, holds this prompt in its first slot and every other slot empty: an open code block, or a line that reads as one of the log's own headings, would break it. */
export function holdsPrompt(text: string, prompt: string): boolean {
  const { turns } = parseLog(text);
  return (
    turns.length === SLOTS &&
    turns.every((t) => !t.answer && t.prompt === (t.n === 1 ? inSlot(prompt) : ""))
  );
}

/** Everything a new log will be, worked out before it is written. */
export function planLog(ask: {
  /** The series' folder, home-relative: "brains/Sessions/Book". */
  series: string;
  /** The series' logs; none for a new series. */
  logs: LogInfo[];
  /** The names of the series' summaries. */
  summaries?: readonly string[];
  /** A new series' letters; its name's initials when none are given. A series with logs keeps its own. */
  letters?: string;
  prompt: string;
  model: string;
  day: Date;
  /** The notes only this session reads first. */
  reads?: readonly string[];
}): LogPlan {
  const folderName = ask.series.split("/").pop() ?? ask.series;
  const code = lettersOf(ask.logs) ?? ask.letters ?? initials(folderName);
  const session = `${code}.${nextNumber(code, ask.logs, ask.summaries)}`;
  const date = dotted(ask.day);
  const title = provisional(ask.prompt);
  const path = `${ask.series}/${LOGS_FOLDER}/${session} - Prompt Log - ${date} -- ${title}.md`;
  const slots: string[] = [];
  for (let n = 1; n <= SLOTS; n++) {
    const said = n === 1 ? `${inSlot(ask.prompt)}\n` : "";
    slots.push(`## Prompt ${n}:\n${said}\n### Answer ${n}:\n`);
  }
  const text = [
    "---",
    `tags: [log, ${code.toLowerCase()}]`,
    `session: ${session}`,
    `date: ${date}`,
    `title: ${title}`,
    `model: ${ask.model.trim()}`,
    ...(ask.reads?.length ? [readLine(path, ask.reads)] : []),
    "---",
    "",
    slots.join("\n"),
  ].join("\n");
  return { code, session, date, title, path, text };
}

/**
 * What an AI is told to start the session, in the person's words: the foundation first, then
 * what the series reads first and the log, with the notes it names for itself — so an AI is told
 * of them whatever the home's own rules for logs say. A path stands in quotes, since it holds spaces.
 */
export function openingLine(
  path: string,
  reads: {
    /** The file every AI reads first in this home; null where there is none. */
    root?: string | null;
    first?: string | null;
    own?: boolean;
  } = {},
): string {
  const { root = "AGENTS.md", first, own } = reads;
  const before = [
    ...(root ? [`${root} and what it brings in`] : []),
    ...(first ? [`"${first}" and the notes it names`] : []),
  ].join(", then ");
  const start = before ? `Read ${before}, then take` : "Take";
  return `${start} up the log at "${path}"${own ? ", read the notes it names at `read:`," : ""} and answer its first prompt.`;
}
