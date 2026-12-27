import { randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { APART_LINE, GITHUB, GITHUB_LIST, type GitHubRoom } from "../../shared/github";
import { clashes, Refused, textOf, versionOf, within } from "../disk/guard";
import { swapIn } from "../disk/swap";

// THE REPOSITORIES' ROOM in a home: `github/`, a folder for each repository, each a git repository of
// its own; the list of them in `parts/github/`; and, where the home itself is in git, one line
// that leaves `github/` out — git would keep a pointer to each repository there, and none of its
// files. The list travels with the home, the repositories do not: each has its own place on GitHub.

const IGNORE = ".gitignore";

/** The form of the list this MY.UX writes. */
export const LIST_FORMAT = 1;

const missing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === "ENOENT";

/** What stands at a full path, a shortcut taken for itself; null when nothing does. */
const at = (full: string) =>
  lstat(full).catch((error) => {
    if (missing(error)) return null;
    throw error;
  });

/** A line of a `.gitignore` that speaks of the folder, in every way git takes it. */
const NAMES_IT = new RegExp(`^(!?)/?${GITHUB}(?:/\\*{0,2})?\\s*$`);

/** Whether a `.gitignore` leaves the whole of `github/` out; the last line that speaks of it counts, as in git. */
export function leavesOut(text: string): boolean {
  let out = false;
  for (const line of text.split(/\r?\n/)) {
    const said = NAMES_IT.exec(line);
    if (said) out = !said[1];
  }
  return out;
}

/** The same text with the line that leaves `github/` out at its end, in the text's own line ends. */
export function withApart(text: string): string {
  if (leavesOut(text)) return text;
  const end = text.includes("\r\n") ? "\r\n" : "\n";
  return `${text}${text === "" || text.endsWith("\n") ? "" : end}${APART_LINE}${end}`;
}

/** Whether the home is in git: its own repository, or a folder of a larger one. */
async function inGit(home: string): Promise<boolean> {
  for (let folder = await realpath(home); ; folder = path.dirname(folder)) {
    if (await at(path.join(folder, ".git"))) return true;
    if (folder === path.dirname(folder)) return false;
  }
}

/** The home's `.gitignore`, as bytes; null when there is none. Git follows no shortcut there, and neither does MY.UX. */
async function ignoreOf(home: string): Promise<Uint8Array | null> {
  const file = path.join(home, IGNORE);
  const there = await at(file);
  if (!there) return null;
  if (!there.isFile()) throw new Refused("outside");
  return readFile(file);
}

/** Writes the line into the home's `.gitignore`, where the home is in git and it is not there yet. */
async function setApart(home: string): Promise<void> {
  if (!(await inGit(home))) return;
  const was = await ignoreOf(home);
  const text = was ? textOf(was) : "";
  const next = withApart(text);
  if (next === text) return;
  const file = path.join(home, IGNORE);
  await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, next, {
    // changed meanwhile, by git or by hand: refused, never written over
    still: async () => {
      const now = await ignoreOf(home);
      if ((now && versionOf(now)) !== (was && versionOf(was))) throw new Refused("changed");
    },
  });
}

/** Makes a folder of the home where none is; a neighbour differing only in capitals, or a file of that name, refuses it. */
async function makeFolder(home: string, relative: string): Promise<void> {
  const full = await within(home, relative);
  const there = await stat(full).catch(() => null);
  if (there?.isDirectory()) return;
  if (there) throw new Refused("exists");
  if (clashes(path.basename(full), await readdir(path.dirname(full))))
    throw new Refused("same-name");
  await mkdir(full, { recursive: true });
}

const isFolder = (home: string, relative: string) =>
  within(home, relative)
    .then(stat)
    .then(
      (s) => s.isDirectory(),
      () => false,
    );
const isFile = (home: string, relative: string) =>
  within(home, relative)
    .then(stat)
    .then(
      (s) => s.isFile(),
      () => false,
    );

/** What of the room the home holds. */
export async function gitHubRoom(home: string): Promise<GitHubRoom> {
  const [folder, list, git] = await Promise.all([
    isFolder(home, GITHUB),
    isFile(home, GITHUB_LIST),
    inGit(home),
  ]);
  if (!git) return { folder, list, apart: null };
  // one that cannot be read leaves nothing out, as far as MY.UX can tell; making the room says why
  const said = await ignoreOf(home)
    .then((bytes) => (bytes ? leavesOut(textOf(bytes)) : false))
    .catch(() => false);
  return { folder, list, apart: said };
}

/**
 * Makes what is missing of the room, and leaves the rest as it is: the line first, so that no
 * repository ever lies there before the home's git knows; then the folder; then the empty list.
 */
export async function makeGitHubRoom(home: string): Promise<GitHubRoom> {
  await setApart(home);
  await makeFolder(home, GITHUB);
  await makeFolder(home, path.posix.dirname(GITHUB_LIST));
  const list = await within(home, GITHUB_LIST);
  const empty = `${JSON.stringify({ format: LIST_FORMAT, repositories: [] }, null, 2)}\n`;
  await writeFile(list, empty, { flag: "wx" }).catch((error) => {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  });
  return gitHubRoom(home);
}
