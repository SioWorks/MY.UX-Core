import { linksIn, linkTo, nameOf, normalise, resolve } from "@myux/kit";
import { SUMMARIES_FOLDER } from "./read";

// WHAT A SESSION READS FIRST, beyond what every session reads: the notes its series names — in
// `READ FIRST.md`, a note in the series' folder, written as the person's own words to their AI —
// and those only this session needs, named in its log's front matter at `read:`. Both name notes
// by links, so a note renamed or moved is still found. Pure: the page shows the list, changes it
// and tells the AI of it by what stands here.

export const READ_FIRST = "READ FIRST.md";
export const readFirstOf = (series: string): string => `${series}/${READ_FIRST}`;

/** A note a list names. `key` tells it from the others: its path, or — it leads nowhere — what is written there. */
export type Named = { key: string; path: string | null; name: string };

/** The notes a text names by links, in its order, each once. */
export function notesNamed(text: string, from: string, notes: readonly string[]): Named[] {
  const found = new Map<string, Named>();
  for (const link of linksIn(text)) {
    const path = resolve(from, link, notes);
    const key = path ?? link.target;
    if (!found.has(key))
      found.set(key, { key, path, name: path ? nameOf(path) : link.text || link.target });
  }
  return [...found.values()];
}

/** The file of the home a link's path leads to, whether MY.UX lists it or not: a repository's, or a skill's, is no note of a brain and is read all the same. Null for a name, and for a path out of the home. */
export function fileAt(from: string, target: string): string | null {
  let path = target.split("#")[0] ?? "";
  try {
    path = decodeURIComponent(path);
  } catch {
    // a path that is not percent-encoded is taken as it is
  }
  return /\.md$/i.test(path)
    ? normalise(`${from.split("/").slice(0, -1).join("/")}/${path}`) || null
    : null;
}

/** The words of these files together, each counted once: what the foundation brings in, a series may name too. */
export const wordsTogether = (
  reads: readonly { key: string; path: string | null; words: number | null }[],
): number =>
  [...new Map(reads.map((r) => [r.path ?? r.key, r.words ?? 0])).values()].reduce(
    (sum, words) => sum + words,
    0,
  );

/** A line of a list: its indent, its number or its dash, and the space after. */
const ITEM = /^(\s*)(?:(\d+)([.)])|[-*+])(\s+)/;
const blank = (line: string | undefined) => !line?.trim();
/** More of the item above: indented, and no item itself. */
const goesOn = (line: string | undefined) =>
  !blank(line) && /^\s/.test(line ?? "") && !ITEM.test(line ?? "");

const indentOf = (line: string | undefined) => /^\s*/.exec(line ?? "")?.[0].length ?? 0;
/** Where an item ends: after every line set in deeper than it, past a blank line too. */
function endOf(lines: readonly string[], at: number): number {
  let end = at + 1;
  for (;;) {
    let next = end;
    while (next < lines.length && blank(lines[next])) next++;
    if (next >= lines.length || indentOf(lines[next]) <= indentOf(lines[at])) return end;
    end = next + 1;
  }
}

/** Whether a line belongs to a list: an item, more of one, or a blank line between two. */
function listed(lines: readonly string[], at: number): boolean {
  const part = (i: number) => ITEM.test(lines[i] ?? "") || goesOn(lines[i]);
  if (!blank(lines[at])) return part(at);
  return at > 0 && at < lines.length - 1 && part(at - 1) && part(at + 1);
}

/** Numbers a list again from its first item on; a list of dashes stays as it is. */
function renumber(lines: string[], within: number): void {
  let top = within;
  while (top > 0 && listed(lines, top - 1)) top--;
  const [, indent, first] = ITEM.exec(lines[top] ?? "") ?? [];
  let n = Number(first);
  if (!Number.isFinite(n)) return;
  for (let i = top; i < lines.length && listed(lines, i); i++) {
    const m = ITEM.exec(lines[i] ?? "");
    if (m?.[2] && m[1] === indent) lines[i] = (lines[i] ?? "").replace(ITEM, `$1${n++}$3$4`);
  }
}

/** Takes an item out of its list, with all that belongs to it; the numbers after it move up. */
function takeOut(lines: string[], at: number): void {
  let top = at;
  while (top > 0 && listed(lines, top - 1)) top--;
  const first = ITEM.exec(lines[top] ?? "")?.[2];
  let end = endOf(lines, at);
  // between blank lines, one of the two goes along
  if (blank(lines[end]) && blank(lines[at - 1]) && end < lines.length - 1) end++;
  lines.splice(at, end - at);
  // the list goes on from the number it began with, whichever item was taken out
  if (first) lines[top] = (lines[top] ?? "").replace(/^(\s*)\d+(?=[.)]\s)/, `$1${first}`);
  renumber(lines, top);
}

/** The series' list with this note at its end; a list made, where there is none yet. */
export function withNote(text: string | null, series: string, note: string): string {
  const link = linkTo(readFirstOf(series), note);
  if (!text?.trim())
    return `# ${nameOf(series)}: read first\n\nBefore you answer my first prompt in a session of this series, read these notes, in this order:\n\n1. ${link}\n`;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  let last = linksIn(text)
    .map((l) => l.line - 1)
    .filter((i) => ITEM.test(lines[i] ?? ""))
    .at(-1);
  if (last === undefined) return `${text.trimEnd()}${eol}${eol}1. ${link}${eol}`;
  // named in a list within the list: the item it belongs to
  for (let i = last - 1; i >= 0 && indentOf(lines[last]) > 0 && listed(lines, i); i--)
    if (ITEM.test(lines[i] ?? "") && indentOf(lines[i]) < indentOf(lines[last])) last = i;
  const end = endOf(lines, last);
  const m = ITEM.exec(lines[last] ?? "");
  const mark = m?.[2]
    ? `${m[1]}${Number(m[2]) + 1}${m[3]}${m[4]}`
    : (ITEM.exec(lines[last] ?? "")?.[0] ?? "- ");
  lines.splice(end, 0, `${mark}${link}`);
  renumber(lines, end);
  return lines.join(eol);
}

/**
 * The series' list without this note. Its item goes, with what is set in under it, when it
 * stands there for this note alone; where that names others too, or in a sentence, its name stays
 * and leads nowhere.
 */
export function withoutNote(
  text: string,
  series: string,
  key: string,
  notes: readonly string[],
): string {
  const from = readFirstOf(series);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  for (;;) {
    const links = linksIn(text);
    const link = links.find((l) => (resolve(from, l, notes) ?? l.target) === key);
    if (!link) return text;
    const lines = text.split(/\r?\n/);
    const at = link.line - 1;
    const end = ITEM.test(lines[at] ?? "") ? endOf(lines, at) : at + 1;
    const alone = !links.some((l) => l !== link && l.line > at && l.line <= end);
    if (alone && ITEM.test(lines[at] ?? "")) {
      takeOut(lines, at);
      text = lines.join(eol);
    } else text = text.slice(0, link.from) + link.text + text.slice(link.to);
  }
}

/** The line of a log's front matter that names the notes only its session needs. */
export const readLine = (log: string, notes: readonly string[]): string =>
  `read: "${notes.map((n) => linkTo(log, n)).join(", ")}"`;

/** The series' newest summary, as its path: the highest number, by its file's name. */
export function newestSummary(series: string, names: readonly string[]): string | null {
  const numbered = names
    .map((name) => ({ name, n: Number(/\.(\d+) - Summary - .*\.md$/i.exec(name)?.[1] ?? -1) }))
    .filter((s) => s.n >= 0)
    .sort((a, b) => b.n - a.n)[0];
  return numbered ? `${series}/${SUMMARIES_FOLDER}/${numbered.name}` : null;
}

/** A summary's name as it is told: its session and its title; its file's name, when it is no such name. */
export function summaryName(path: string): string {
  const [, session, title] = / *([^/]+?) - Summary - .*? -- (.+)\.md$/i.exec(path) ?? [];
  return session ? `${session} · ${title}` : nameOf(path);
}

/** What New log changed in the series' list: notes put at its end, and notes taken out. */
export type ListChange = { add: readonly string[]; out: readonly string[] };

/** The list as it stands with these changes. */
export const changed = (named: readonly Named[], { add, out }: ListChange): Named[] => [
  ...named.filter((n) => !out.includes(n.key)),
  ...add
    .filter((p) => !named.some((n) => n.key === p))
    .map((path) => ({ key: path, path, name: nameOf(path) })),
];

/** The list's text with these changes; what is there already is not put in twice. Null: nothing to write. */
export function rewritten(
  text: string | null,
  series: string,
  { add, out }: ListChange,
  notes: readonly string[],
): string | null {
  let now = text;
  for (const key of out) if (now !== null) now = withoutNote(now, series, key, notes);
  for (const note of add) {
    const there =
      now !== null && notesNamed(now, readFirstOf(series), notes).some((n) => n.key === note);
    if (!there) now = withNote(now, series, note);
  }
  return now === text ? null : now;
}
