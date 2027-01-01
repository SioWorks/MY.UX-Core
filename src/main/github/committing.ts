import { lstat, rm, stat } from "node:fs/promises";
import path from "node:path";
import type { Held, ToCommit } from "../../shared/github";
import { gitHere } from "../programs/git";
import { NotFetched } from "./fetching";
import { counted } from "./looking";
import { type Meant, repositoryAt } from "./repository";
import { lookForKeys, PATCH } from "./secrets";
import {
  branchOf,
  chosenOf,
  gitOf,
  hasHook,
  isThere,
  type LaidOut,
  laidOut,
  must,
  waitingIn,
} from "./waiting";

// A COMMIT: the files the person ticked, under the words they wrote. What goes in is laid out at
// the side first, in git's own store, looked through for keys there, and only then made a commit:
// what was looked at is what goes in, whoever writes on in the folder meanwhile. Refused at any
// point, the repository is as it was. No hook of the repository runs; its own checks at a commit are
// told of, and left out.

/** Whether nothing stands where a file that is gone comes back: not something else of its name — on some disks in other capitals too — and no file where a folder on its way has to be. */
async function isFree(folder: string, file: string): Promise<boolean> {
  const names = file.split("/");
  for (let i = 1; i <= names.length; i++) {
    const there = await lstat(path.join(folder, ...names.slice(0, i))).catch(
      (error: NodeJS.ErrnoException) => (error.code === "ENOENT" ? null : error),
    );
    if (!there) return true;
    if (there instanceof Error || i === names.length || !there.isDirectory()) return false;
  }
  return true;
}

/** More files than a person looks through: as a rule a folder git should leave out. */
const MOST_FILES = 1000;
/** GitHub takes no file over this. */
const LARGEST = 100 * 1024 * 1024;
const LONGEST_WORDS = 10_000;
/** The most of the changes an AI is sent, and of one file. */
const MOST_SENT = 40_000;
const MOST_OF_ONE = 6_000;

const quietly = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The commits of the home's repositories. `trash` puts a file into the computer's bin. */
export function keepCommitting(
  findGit = gitHere,
  trash: (full: string) => Promise<void> = (full) => rm(full, { recursive: true }),
) {
  const meant = repositoryAt(findGit);
  /** The repositories a commit is being made in. */
  const working = new Set<string>();
  /** What is being done to them, from the moment it is asked for. */
  const going = new Set<Promise<unknown>>();
  /** One thing at a time in a repository, and none while another program is at work in its git. */
  async function alone<T>(repository: Meant, work: (repository: Meant) => Promise<T>): Promise<T> {
    const { folder } = repository;
    if (working.has(folder)) throw new NotFetched("at-work");
    working.add(folder);
    try {
      const lock = path.join(await gitOf(repository), "index.lock");
      if (await isThere(lock)) throw new NotFetched("at-work");
      return await work(repository);
    } finally {
      working.delete(folder);
    }
  }

  /** The same, for the repository of this name. None of it is ended halfway: MY.UX closes when it is done. */
  function onlyHere<T>(
    home: string,
    name: string,
    work: (repository: Meant) => Promise<T>,
  ): Promise<T> {
    const all = meant(home, name).then((repository) => alone(repository, work));
    const over = () => void going.delete(all);
    going.add(all);
    all.then(over, over);
    return all;
  }

  async function heldBack(
    repository: Meant,
    { before, tree, aside }: LaidOut,
  ): Promise<Held | null> {
    const look = lookForKeys();
    await must(repository, [...PATCH, "--unified=0", before, tree], { take: look.take, aside });
    return look.end();
  }

  async function make(
    repository: Meant,
    files: Awaited<ReturnType<typeof chosenOf>>,
    words: string,
    seen: string | null,
  ): Promise<Held | null> {
    const branch = await branchOf(repository);
    // git would make up a name out of the computer's; a commit keeps it for good
    const who = await repository.ask([
      "-c",
      "user.useConfigOnly=true",
      "var",
      "GIT_COMMITTER_IDENT",
    ]);
    if (who.code !== 0) throw new NotFetched("who");
    for (const { path: name, kind } of files)
      if (kind !== "gone") {
        const size = await stat(path.join(repository.folder, name)).then(
          (s) => s.size,
          () => 0,
        );
        if (size > LARGEST) throw new NotFetched("too-heavy");
      }
    return laidOut(repository, files, true, async (its) => {
      const { head, before, tree } = its;
      if (tree === before) throw new NotFetched("nothing");
      const held = await heldBack(repository, its);
      if (held && held.mark !== seen) return held;
      const signs = await repository.answer("config", "--type=bool", "--get", "commit.gpgSign");
      const id = (
        await must(
          repository,
          [
            ...["-c", "user.useConfigOnly=true", "commit-tree", tree],
            ...(head ? ["-p", head] : []),
            ...(signs?.trim() === "true" ? ["-S"] : []),
          ],
          { input: `${words}\n` },
        )
      ).trim();
      const subject = words.split("\n")[0] ?? "";
      const done = await repository.ask([
        ...["update-ref", "-m", `commit${head ? "" : " (initial)"}: ${subject}`],
        ...[branch, id, head ?? ""],
      ]);
      // somebody committed meanwhile: theirs stands
      if (done.code !== 0) throw new NotFetched("changed");
      // the repository's own notes follow; for these files they say what the commit says
      for (let tries = 0; ; tries++) {
        const { code, said } = await repository.ask(
          ["--literal-pathspecs", "reset", "-q", "--pathspec-from-file=-", "--pathspec-file-nul"],
          { input: files.map((f) => `${f.path}\0`).join("") },
        );
        if (code === 0) break;
        if (tries === 10) {
          console.error(said);
          break;
        }
        await quietly(200);
      }
      return null;
    });
  }

  return {
    /** What waits to be committed, file by file. */
    async changes(home: string, name: string): Promise<ToCommit> {
      const repository = await meant(home, name);
      const [files, checks] = await Promise.all([
        waitingIn(repository),
        hasHook(repository, "pre-commit", "commit-msg", "prepare-commit-msg"),
      ]);
      if (files.length > MOST_FILES) throw new NotFetched("too-many");
      return { files: await counted(repository, files), checks };
    },

    /** Commits these files under these words. Answers with what holds it back, if something looks like a key; `seen` is the mark of what the person has seen of that and lets through. */
    async commit(
      home: string,
      name: string,
      paths: string[],
      words: string,
      seen: string | null,
    ): Promise<Held | null> {
      const said = words.replace(/\r\n?/g, "\n").trim().slice(0, LONGEST_WORDS);
      if (!said) throw new NotFetched("no-words");
      return onlyHere(home, name, async (repository) =>
        make(repository, await chosenOf(repository, paths), said, seen),
      );
    },

    /** Puts a file back as the last commit has it; what stands there now goes into the computer's bin. A new one goes there whole. */
    undo: (home: string, name: string, file: string): Promise<void> =>
      onlyHere(home, name, async (repository) => {
        const [it] = await chosenOf(repository, [file]);
        if (!it) return;
        if (it.kind === "gone") {
          if (!(await isFree(repository.folder, file))) throw new NotFetched("in-the-way");
        } else
          await trash(path.join(repository.folder, ...file.split("/"))).catch((error) => {
            console.error(error);
            throw new NotFetched("bin");
          });
        await must(
          repository,
          it.kind === "new"
            ? ["--literal-pathspecs", "rm", "-q", "-f", "--cached", "--ignore-unmatch", "--", file]
            : [
                ...["--literal-pathspecs", "restore", "--source=HEAD", "--staged", "--worktree"],
                ...["--", file],
              ],
        );
      }),

    /**
     * Takes the last commit back, while GitHub does not have it: its files wait again as they
     * stood before it, and its words are handed back. Nothing in the folder changes.
     */
    takeBack: (home: string, name: string, id: string): Promise<string> =>
      onlyHere(home, name, async (repository) => {
        const branch = await branchOf(repository);
        const head = (await repository.answer("rev-parse", "-q", "--verify", "HEAD"))?.trim();
        if (!head || head !== id) throw new NotFetched("changed");
        const there = await repository.answer(
          ...["for-each-ref", "--count=1", "--contains", id, "refs/remotes/origin"],
        );
        if (there?.trim()) throw new NotFetched("pushed");
        const [, before, other] = (
          await must(repository, ["rev-list", "--parents", "--max-count=1", id])
        )
          .trim()
          .split(" ");
        if (other) throw new NotFetched("joined");
        const words = await must(repository, [
          "log",
          "-1",
          "--no-show-signature",
          "--format=%B",
          id,
        ]);
        const done = await repository.ask(
          before
            ? ["update-ref", "-m", "taken back", branch, before, id]
            : ["update-ref", "-d", branch, id],
        );
        if (done.code !== 0) throw new NotFetched("changed");
        return words.trim();
      }),

    /**
     * What these files would change, in words for an AI: the names, the lines, the last commits'
     * own words. Null where something in it looks like a key: then nothing of it goes anywhere.
     */
    async inWords(home: string, name: string, paths: string[]): Promise<string | null> {
      const repository = await meant(home, name);
      const files = await chosenOf(repository, paths);
      return laidOut(repository, files, false, async (its) => {
        const { head, before, tree, aside } = its;
        if (await heldBack(repository, its)) return null;
        const patch = await must(repository, [...PATCH, "--unified=2", before, tree], { aside });
        const last = head
          ? await repository.answer("log", "-6", "--no-show-signature", "--format=%s")
          : "";
        const pieces = patch.split(/^(?=diff --git )/m).filter(Boolean);
        const each = Math.max(400, Math.min(MOST_OF_ONE, Math.floor(MOST_SENT / pieces.length)));
        const cut = pieces.map((p) => (p.length > each ? `${p.slice(0, each)}\n[cut]\n` : p));
        return [
          `<earlier>\n${last?.trim() ?? ""}\n</earlier>`,
          `<files>\n${files
            .map((f) => `${f.kind}: ${f.path}`)
            .join("\n")
            .slice(0, MOST_OF_ONE)}\n</files>`,
          `<changes>\n${cut.join("").slice(0, MOST_SENT)}\n</changes>`,
        ].join("\n");
      });
    },

    /** Whether a commit is being made or taken back, or a file put back. */
    busy: () => going.size > 0,

    /** Waits until all of that is done. It is not ended, as a fetch is: cut off, a commit would be left unmade, and nobody told. */
    finished: async (): Promise<void> => {
      await Promise.allSettled(going);
    },
  };
}
