import { stat } from "node:fs/promises";
import path from "node:path";
import type { FileChange, FileLines, History, InCommit, Line, Place } from "../../shared/github";
import { type Aside, gitHere } from "../programs/git";
import { NotFetched } from "./fetching";
import { type Meant, repositoryAt } from "./repository";
import { PATCH } from "./secrets";
import { commitsFrom, LOG } from "./standing";
import { chosenOf, laidOut, must, treeOf } from "./waiting";

// A LOOK INSIDE: what changed in a file, line by line — one that waits to be committed, or one of
// an earlier commit — and the history, a commit under the other. Looking writes nothing into the
// repository: what has to be laid out for it lies at the side, and goes again.

/** A file larger than this is not looked through; nor are its lines counted. */
const LARGEST = 2 * 1024 * 1024;
/** The most lines of a file that are told, and the longest one; a note's paragraph is one line. */
const MOST_LINES = 1500;
const LONGEST = 4000;
/** How many files have their lines counted, at most, and how large all of them may be together. */
const MOST_COUNTED = 400;
const MOST_TOGETHER = 32 * 1024 * 1024;
/** The commits on a page of the history; the most files told of one commit. */
const PAGE = 30;
const MOST_FILES = 1000;

/** What a patch of one file says, place by place. How many lines belong to the file is counted, never guessed: a line of it may look like a patch's own. */
export function linesIn(patch: string): { places: Place[]; more: number } {
  const places: Place[] = [];
  let was = 0;
  let now = 0;
  let told = 0;
  let more = 0;
  for (const line of patch.split("\n")) {
    const place = places.at(-1);
    const kind: Line["kind"] | undefined = (
      { " ": "same", "+": "new", "-": "gone" } as Record<string, Line["kind"]>
    )[line[0] ?? ""];
    if (place && kind && (kind === "gone" ? was > 0 : now > 0)) {
      if (kind !== "new") was--;
      if (kind !== "gone") now--;
      if (told++ >= MOST_LINES) {
        more++;
        continue;
      }
      const text = line.slice(1).replace(/\r$/, "");
      place.lines.push({
        kind,
        text: text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text,
      });
      continue;
    }
    const at = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!at) continue;
    was = Number(at[2] ?? 1);
    now = Number(at[4] ?? 1);
    places.push({ was: Number(at[1]), now: Number(at[3]), lines: [] });
  }
  return { places: places.filter((p) => p.lines.length), more };
}

/** How many lines come and go, by the file, from git's own count; a file that is no text has none. */
function countsIn(said: string): Map<string, { new: number; gone: number }> {
  const counts = new Map<string, { new: number; gone: number }>();
  for (const line of said.split("\0")) {
    const [come = "", gone = "", ...name] = line.split("\t");
    if (/^\d+$/.test(come)) counts.set(name.join("\t"), { new: Number(come), gone: Number(gone) });
  }
  return counts;
}

/** How large a file is as it stands in the folder; one that is gone is none. */
const sizeHere = ({ folder }: Meant, file: FileChange): Promise<number> =>
  file.kind === "gone"
    ? Promise.resolve(0)
    : stat(path.join(folder, ...file.path.split("/"))).then(
        (s) => s.size,
        () => 0,
      );

const COUNT = ["diff-tree", "-r", "--numstat", "-z", "--no-renames", "--no-ext-diff"];

/** The files with how many of their lines come and go. A count that cannot be had is left out, and nothing is refused for it. */
export async function counted(repository: Meant, files: FileChange[]): Promise<FileChange[]> {
  const mine = files.filter((f) => !f.itsOwn);
  if (mine.length > MOST_COUNTED) return files;
  // asked before anything is laid out: a film that waits to be committed is not copied to be counted
  const sizes = await Promise.all(mine.map((f) => sizeHere(repository, f)));
  let room = MOST_TOGETHER;
  const looked = mine.filter((_, i) => {
    const size = sizes[i] ?? 0;
    if (size > LARGEST || size > room) return false;
    room -= size;
    return true;
  });
  if (!looked.length) return files;
  const counts = await laidOut(repository, looked, false, async ({ before, tree, aside }) =>
    countsIn(
      await must(repository, ["-c", `core.bigFileThreshold=${LARGEST}`, ...COUNT, before, tree], {
        aside,
      }),
    ),
  ).catch(() => null);
  if (!counts) return files;
  return files.map((f) => {
    const lines = counts.get(f.path);
    return lines ? { ...f, lines } : f;
  });
}

/** How large a file is among these; null where it is not. */
async function sizeIn(
  repository: Meant,
  tree: string,
  file: string,
  aside?: Aside,
): Promise<number | null> {
  const said = await must(
    repository,
    ["--literal-pathspecs", "ls-tree", "-l", "-z", tree, "--", file],
    { aside },
  );
  const size = /^\d+ \w+ \w+ +(\d+|-)\t/.exec(said)?.[1];
  return size === undefined ? null : Number(size) || 0;
}

/** What changed in a file between these two. */
async function between(
  repository: Meant,
  before: string,
  after: string,
  file: string,
  aside?: Aside,
): Promise<FileLines> {
  const [was, now] = await Promise.all([
    sizeIn(repository, before, file, aside),
    sizeIn(repository, after, file, aside),
  ]);
  if (was === null && now === null) throw new NotFetched("changed");
  if ((was ?? 0) > LARGEST || (now ?? 0) > LARGEST) return { what: "too-large", was, now };
  const patch = await must(
    repository,
    ["--literal-pathspecs", ...PATCH, "--unified=3", before, after, "--", file],
    { aside },
  );
  if (/^Binary files .* differ$/m.test(patch.slice(0, 4000))) return { what: "no-text", was, now };
  return { what: "text", ...linesIn(patch) };
}

const isCommit = (id: string) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(id);

/** The looks into the home's repositories. */
export function keepLooking(findGit = gitHere) {
  const meant = repositoryAt(findGit);

  /** A commit's files, and those of the one before it; of one that joins two sides, the side it was made on. */
  async function around(repository: Meant, id: string): Promise<{ before: string; after: string }> {
    if (!isCommit(id)) throw new NotFetched("missing");
    const [, parent] = (await must(repository, ["rev-list", "--parents", "--max-count=1", id]))
      .trim()
      .split(" ");
    return {
      before: await treeOf(repository, parent ?? null),
      after: await treeOf(repository, id),
    };
  }

  return {
    /** What changed in a file: one that waits, or, with a commit named, what that one did to it. */
    async lines(
      home: string,
      name: string,
      file: string,
      commit: string | null,
    ): Promise<FileLines> {
      const repository = await meant(home, name);
      if (commit) {
        const { before, after } = await around(repository, commit);
        return between(repository, before, after, file);
      }
      const files = await chosenOf(repository, [file]);
      const [now = 0] = await Promise.all(files.map((f) => sizeHere(repository, f)));
      if (now > LARGEST) {
        const head = (await repository.answer("rev-parse", "-q", "--verify", "HEAD"))?.trim();
        const was = head ? await sizeIn(repository, head, file) : null;
        return { what: "too-large", was, now };
      }
      return laidOut(repository, files, false, ({ before, tree, aside }) =>
        between(repository, before, tree, file, aside),
      );
    },

    /** The history, the last commit first, a page at a time: from the commit the first page began with, so that none made meanwhile moves the next. */
    async history(
      home: string,
      name: string,
      from: string | null,
      after: number,
    ): Promise<History> {
      const repository = await meant(home, name);
      const start =
        from && isCommit(from)
          ? from
          : (await repository.answer("rev-parse", "-q", "--verify", "HEAD"))?.trim();
      if (!start) return { from: "", commits: [], more: false };
      const skip = Math.max(0, Math.floor(after) || 0);
      const [log, waiting] = await Promise.all([
        must(repository, [...LOG, `--max-count=${PAGE + 1}`, `--skip=${skip}`, start]),
        repository.answer("rev-list", "--max-count=1000", start, "--not", "--remotes=origin"),
      ]);
      const waits = new Set(waiting?.split("\n"));
      const commits = commitsFrom(log, (id) => waits.has(id));
      return { from: start, commits: commits.slice(0, PAGE), more: commits.length > PAGE };
    },

    /** What one commit did: all its words, and its files. */
    async inCommit(home: string, name: string, id: string): Promise<InCommit> {
      const repository = await meant(home, name);
      const { before, after } = await around(repository, id);
      const [words, names, counts] = await Promise.all([
        must(repository, ["log", "-1", "--no-show-signature", "--format=%B", id]),
        must(repository, [
          ...["diff-tree", "-r", "--name-status", "-z", "--no-renames"],
          ...[before, after],
        ]),
        must(repository, [...COUNT, before, after]),
      ]);
      const count = countsIn(counts);
      const said = names.split("\0");
      const files: FileChange[] = [];
      for (let i = 0; i + 1 < said.length && files.length < MOST_FILES; i += 2) {
        const file = said[i + 1] ?? "";
        const lines = count.get(file);
        files.push({
          path: file,
          kind: said[i] === "A" ? "new" : said[i] === "D" ? "gone" : "changed",
          ...(lines && { lines }),
        });
      }
      return { words: words.trim(), files };
    },
  };
}
