import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { codeIn } from "../../shared/links";
import { type Beside, SKILL_FILE, type Skill } from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, Refused, textOf } from "../disk/guard";
import { wordsIn } from "../notes/foundation";

// ONE SKILL, READ: its name and its line from the front of `SKILL.md`, what its text names and calls,
// and what lies beside it. The same for the person's own and for those of others.

const FRONT = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** A text apart: what stands at its front, for programs, and the text itself. */
export function frontOf(text: string): { front: string; body: string } {
  const front = FRONT.exec(text);
  return front
    ? { front: front[1] ?? "", body: text.slice(front[0].length) }
    : { front: "", body: text };
}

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

/** A file that is a program, by its name. */
export const PROGRAM = /\.(?:sh|bash|zsh|ps1|bat|cmd|[cm]?js|ts|py|rb|pl|php)$/i;
/** Far more than any skill has to show; the largest met so far had 151. */
const SHOWN = { files: 500, deep: 5 };
/** The most of a folder that is taken into the home, or held against another. */
export const MOST_FILES = 2000;
const WHOLE = { files: MOST_FILES, deep: 20 };

/**
 * Every file under a folder, from there; hidden ones and names no system could hold are left out. To be
 * shown, the first few hundred will do. `whole`: no other is left out without a word, and a folder with too
 * many is refused. `only`: those of this name, however many others lie around them.
 */
export async function filesUnder(
  folder: string,
  { whole = false, only }: { whole?: boolean; only?: string } = {},
): Promise<string[]> {
  const most = whole || only ? WHOLE : SHOWN;
  const found: string[] = [];
  async function walk(dir: string, relative: string, depth: number): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      const isFull = e.isDirectory() ? depth >= most.deep : found.length >= most.files;
      if (!isSafeName(e.name) || !(e.isDirectory() || e.isFile())) continue;
      if (isFull && whole) throw new Refused("too-large");
      if (isFull || (only && e.isFile() && e.name !== only)) continue;
      const here = relative ? `${relative}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(path.join(dir, e.name), here, depth + 1);
      else found.push(here);
    }
  }
  await walk(folder, "", 0);
  return found.sort((a, b) => a.localeCompare(b));
}
/** The files beside a skill's text, the helpers last. */
const besideOf = async (folder: string): Promise<Beside[]> =>
  (await filesUnder(folder))
    .filter((file) => file !== SKILL_FILE)
    .map((file) => ({ path: file, helper: PROGRAM.test(file) }))
    .sort((a, b) => Number(a.helper) - Number(b.helper));

/** What is known beside a skill's own folder: which connectors its text says it can use, how often it was opened, and where the folder of skills it lies in stands. */
export type Around = {
  wants(text: string): string[][];
  opened(name: string): number | null;
  /** "skills" in a plugin; left out where files are read from the folder of skills itself. */
  under?: string;
};
const NOTHING: Around = { wants: () => [], opened: () => null };
/** A folder of skills has this skill in this folder. */
export const atOf = (folder: string, under?: string) => (under ? `${under}/${folder}` : folder);

/** How many words of a text's line an AI reads at the start: none, where its front keeps it for the person to call by its name. */
export const lineWordsOf = (front: string, line: string) =>
  frontValue(front, "disable-model-invocation")?.toLowerCase() === "true" ? 0 : wordsIn(line);

/** The skill in this folder, or null when there is none that can be read. */
export async function readSkill(folder: string, around = NOTHING): Promise<Skill | null> {
  const file = path.join(folder, SKILL_FILE);
  try {
    if ((await stat(file)).size > NOTE_LIMIT) return null;
    const text = textOf(await readFile(file));
    const { front, body } = frontOf(text);
    const line = frontValue(front, "description") ?? "";
    const beside = await besideOf(folder);
    const name = frontValue(front, "name") || path.basename(folder);
    return {
      name,
      at: atOf(path.basename(folder), around.under),
      line,
      lineWords: lineWordsOf(front, line),
      words: wordsIn(body),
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
