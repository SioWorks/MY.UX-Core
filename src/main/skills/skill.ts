import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { codeIn } from "../../shared/links";
import { type Beside, SKILL_FILE, type Skill } from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, textOf } from "../disk/guard";
import { wordsIn } from "../notes/foundation";

// ONE SKILL, READ: its name and its line from the front of `SKILL.md`, its steps from the text, and
// what lies beside it. The same for the person's own and for those of others.

const FRONT = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** The value of one key at the front, as YAML writes a text: plain, quoted, or a block, over as many lines as it takes. */
export function frontValue(front: string, key: string): string | null {
  const lines = front.split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (at < 0) return null;
  const first = (lines[at] ?? "").slice(key.length + 1).trim();
  const further: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() && !/^\s/.test(line)) break;
    further.push(line.trim());
  }
  const isBlock = /^[>|][-+]?\d?$/.test(first);
  const whole = [isBlock ? "" : first, ...further].join(" ").replace(/\s+/g, " ").trim();
  if (isBlock) return whole;
  if (/^".*"$/.test(whole))
    try {
      return JSON.parse(whole) as string;
    } catch {
      return whole.slice(1, -1);
    }
  if (/^'.*'$/.test(whole)) return whole.slice(1, -1).replaceAll("''", "'");
  return whole.replace(/\s#.*$/, "");
}

const MOST_STEPS = 14;
const bare = (words: string) =>
  words
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*`]/g, "")
    .trim();

/** A step in a few words: what stands bold at its beginning, or its first sentence. */
function shortly(item: string): string {
  const bold = /^\*\*(.+?)\*\*/.exec(item)?.[1];
  const said = bare(bold ?? /^.*?[.:!?](?=\s|$)/.exec(item)?.[0] ?? item).replace(/[.:,]$/, "");
  return said.length > 90 ? `${said.slice(0, 88).trimEnd()}…` : said;
}

/** How a skill goes: its longest numbered list, where it has one of three steps or more; else the headings of its text. */
export function stepsOf(text: string): string[] {
  const code = codeIn(text);
  const isCode = (at: number) => code.some(([from, to]) => at >= from && at < to);
  let longest: string[] = [];
  let list: string[] = [];
  const headings: string[] = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const start = at;
    at += line.length + 1;
    if (isCode(start)) continue;
    const item = /^\d+[.)]\s+(\S.*)/.exec(line)?.[1];
    if (item) list.push(shortly(item));
    // a list goes on over what is set in under its items, and over blank lines
    else if (/^\S/.test(line)) {
      if (list.length > longest.length) longest = list;
      list = [];
    }
    const heading = /^##\s+(\S.*?)\s*#*\s*$/.exec(line)?.[1];
    if (heading) headings.push(bare(heading));
  }
  if (list.length > longest.length) longest = list;
  return (longest.length >= 3 ? longest : headings).slice(0, MOST_STEPS);
}

const MOST_NAMES = 8;
/** A name between backticks that ends as a file does. */
const NAMED =
  /`([^`\n]*[^`\n/\\ ]\.(?:md|txt|jsonc?|ya?ml|toml|csv|html|css|[cm]?[jt]sx?|py|rb|sh|ps1|sql|env(?:\.\w+)?))`/g;
/** The files a skill's text names in its own marks, those beside it left out: "RELEASE.md". */
export function namesIn(text: string, beside: readonly Beside[]): string[] {
  const near = new Set(beside.map((b) => b.path.split("/").pop()));
  const named = [...text.matchAll(NAMED)]
    .map((m) => (m[1] ?? "").trim())
    // a note may have blanks in its name; anything else with one is a command
    .filter((n) => (n.endsWith(".md") || !n.includes(" ")) && !n.includes("://"))
    .map((n) => n.split(/[\\/]/).pop() ?? n);
  return [...new Set(named)].filter((n) => !near.has(n)).slice(0, MOST_NAMES);
}

/** The programs a skill's text may have an AI call, as far as they are known by name. */
const PROGRAMS =
  /^(git|gh|npm|npx|pnpm|yarn|bun|node|deno|python3?|pip3?|uv|ruby|cargo|go|docker|make|curl|jq|ffmpeg|pandoc|psql|sqlite3|vercel|supabase|claude|codex|gemini)\s+\S/;
/** Those it does: what stands in its code, at the beginning of a line. */
export function programsIn(text: string): string[] {
  const called = codeIn(text)
    .flatMap(([from, to]) => text.slice(from, to).split("\n"))
    .map((line) => PROGRAMS.exec(line.replace(/^[`$\s]+/, ""))?.[1])
    .filter((name) => name !== undefined);
  return [...new Set(called)].slice(0, MOST_NAMES);
}

const HELPER = /\.(?:sh|bash|zsh|ps1|bat|cmd|[cm]?js|ts|py|rb|pl|php)$/i;
const MOST_BESIDE = 60;

/** The files beside a skill's text, a few folders deep, the helpers last. */
async function besideOf(folder: string): Promise<Beside[]> {
  const found: Beside[] = [];
  async function walk(dir: string, relative: string, depth: number): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (found.length >= MOST_BESIDE || !isSafeName(e.name)) continue;
      const here = relative ? `${relative}/${e.name}` : e.name;
      if (e.isDirectory() && depth < 3) await walk(path.join(dir, e.name), here, depth + 1);
      else if (e.isFile() && here !== SKILL_FILE)
        found.push({ path: here, helper: HELPER.test(e.name) });
    }
  }
  await walk(folder, "", 0);
  return found.sort((a, b) => Number(a.helper) - Number(b.helper) || a.path.localeCompare(b.path));
}

/** What is known beside a skill's own folder: which plugs its text says it can use, and how often it was opened. */
export type Around = { wants(text: string): string[][]; opened(name: string): number | null };
const NOTHING: Around = { wants: () => [], opened: () => null };

/** The skill in this folder, or null when there is none that can be read. */
export async function readSkill(folder: string, around = NOTHING): Promise<Skill | null> {
  const file = path.join(folder, SKILL_FILE);
  try {
    if ((await stat(file)).size > NOTE_LIMIT) return null;
    const text = textOf(await readFile(file));
    const front = FRONT.exec(text);
    const body = front ? text.slice(front[0].length) : text;
    const line = (front && frontValue(front[1] ?? "", "description")) ?? "";
    const beside = await besideOf(folder);
    const name = (front && frontValue(front[1] ?? "", "name")) || path.basename(folder);
    return {
      name,
      line,
      lineWords: wordsIn(line),
      words: wordsIn(body),
      steps: stepsOf(body),
      names: namesIn(body, beside),
      programs: programsIn(body),
      wants: around.wants(text),
      opened: around.opened(name),
      beside,
    };
  } catch {
    return null;
  }
}

/** Every skill in a folder of skills, A to Z; a shortcut is followed, as the AIs follow it. */
export async function skillsIn(folder: string, around = NOTHING): Promise<Skill[]> {
  const names = await readdir(folder).catch((): string[] => []);
  const read = await Promise.all(
    names.filter(isSafeName).map((name) => readSkill(path.join(folder, name), around)),
  );
  return read.filter((s): s is Skill => s !== null).sort((a, b) => a.name.localeCompare(b.name));
}
