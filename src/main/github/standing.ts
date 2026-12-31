import { lstat, readdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import type {
  Commit,
  GitHubRefusal,
  Inside,
  OverThere,
  ReadBy,
  Standing,
  StartRead,
} from "../../shared/github";
import { isSafeName, textOf, within } from "../disk/guard";
import { readFoundation } from "../notes/foundation";
import { gitHere } from "../programs/git";
import { inTurn } from "../programs/programs";
import { NotFetched, whyNot } from "./fetching";
import { type Meant, repositoryAt } from "./repository";
import { changesOf } from "./waiting";

// HOW A REPOSITORY STANDS — what waits in it to be committed and to be pushed, what waits for it on
// GitHub — and what is in it: its last commits, what an AI reads that starts there, its README.
// Looking writes nothing into the repository and locks nothing in it; GitHub is only asked where its
// branch stands. One request alone changes files: to get the newest, and only where nothing of
// the person's own is in the way.

/** What `git status --porcelain=v2 --branch -z --no-renames` says: where it stands, and the files a commit could take, counted as the tray counts them. */
export function statusOf(said: string) {
  const now = { on: "", branch: "", upstream: "" };
  // a file both sides changed waits to be settled: no commit takes it yet, and it waits all the same
  const unsettled: string[] = [];
  for (const part of said.split("\0")) {
    const head = /^# branch\.(\S+) (.*)$/s.exec(part);
    if (head?.[1] === "oid" && head[2] !== "(initial)") now.on = head[2] ?? "";
    if (head?.[1] === "head" && head[2] !== "(detached)") now.branch = head[2] ?? "";
    if (head?.[1] === "upstream") now.upstream = head[2] ?? "";
    if (part.startsWith("u ")) unsettled.push(part.split(" ").slice(10).join(" "));
  }
  const files = [...unsettled, ...changesOf(said).files.flatMap((f) => (f.itsOwn ? [] : [f.path]))];
  return { ...now, changed: files.length, files: files.slice(0, 6) };
}

/** The commits asked for by git's log, a line each, and read. */
export const LOG = ["log", "-z", "--no-show-signature", "--format=%H%x1f%cI%x1f%an%x1f%s"];
export const commitsFrom = (log: string, waits: (id: string) => boolean): Commit[] =>
  log
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const [id = "", when = "", who = "", words = ""] = line.split("\x1f");
      return { id, when, who, words, waits: waits(id) };
    });

/** Where GitHub's branch stood when it was asked, "" for a branch it does not have; or why it did not say. */
type Said = { at: number; id: string } | { at: number; why: GitHubRefusal };

/** How long GitHub may take to say where its branch stands. */
const PATIENCE_MS = 20_000;

/** The most of a README that is shown. */
const README_MOST = 20_000;

const isThere = (full: string) =>
  lstat(full).then(
    () => true,
    () => false,
  );

/**
 * What an AI reads that starts in the repository. Claude Code reads every CLAUDE.md from the folder
 * it starts in upwards, the outermost first — the home's rules, then the repository's — and an
 * AGENTS.md only where no CLAUDE.md stands in the folder or above it, or one brings it in. Others
 * read the repository's AGENTS.md. In the home itself there is no more than its own.
 */
export async function startReads(
  home: string,
  repository: string,
): Promise<Pick<Inside, "home" | "reads">> {
  const [ofHome, ofRepository, inside] = await Promise.all([
    repository === (await realpath(home)) ? [] : readFoundation(home),
    readFoundation(repository),
    isThere(path.join(repository, ".claude", "CLAUDE.md")),
  ]);
  const isClaudes = (file: string) => /^CLAUDE(?:\.local)?\.md$/.test(file);
  const roots = [...ofHome, ...ofRepository].filter((f) => f.by === null);
  const claudes = inside || roots.some((f) => isClaudes(f.path));
  /** The files a root brings in, itself first. */
  const under = (files: typeof ofHome, root: (file: string) => boolean) => {
    let on = false;
    return files.filter((f) => {
      if (f.by === null) on = root(f.path);
      return on;
    });
  };
  const claudeStarts = (file: string) => (claudes ? isClaudes(file) : true);
  const byClaude = new Set(under(ofRepository, claudeStarts).map((f) => f.path));
  const reads = ofRepository.map(
    (f): StartRead => ({
      path: f.path,
      there: f.there,
      by: byClaude.has(f.path)
        ? f.path === "AGENTS.md"
          ? "every"
          : "claude"
        : ("not-claude" satisfies ReadBy),
    }),
  );
  if (inside) reads.unshift({ path: ".claude/CLAUDE.md", by: "claude", there: true });
  return { home: under(ofHome, claudeStarts).map((f) => f.path), reads };
}

/** The repositories of the home, looked at. `findGit` finds this computer's git. */
export function keepStanding(findGit = gitHere) {
  const meant = repositoryAt(findGit);
  const far = inTurn(4);
  /** What GitHub said last, by the repository's folder. */
  const said = new Map<string, Said>();
  /** The newest being got, by the repository's folder. */
  const getting = new Map<string, { stop: AbortController; ended: Promise<unknown> }>();

  async function look({ folder, answer, count }: Meant) {
    if (!(await isThere(path.join(folder, ".git")))) throw new NotFetched("no-history");
    const words = await answer(
      "status",
      "--porcelain=v2",
      "--branch",
      "-z",
      "--no-renames",
      "--untracked-files=all",
    );
    if (words === null) throw new NotFetched("git");
    const now = statusOf(words);
    const [first, toPush] = await Promise.all([
      answer("symbolic-ref", "--short", "refs/remotes/origin/HEAD"),
      now.on ? count("HEAD", "--branches", "--not", "--remotes=origin") : 0,
    ]);
    // a repository made here and pushed does not know which branch GitHub shows first: the usual one
    const usual = /^(?:main|master)$/.test(now.branch) ? now.branch : "";
    return { ...now, first: first?.trim().replace(/^origin\//, "") || usual, toPush };
  }

  async function overThere(
    { folder, count, answer }: Meant,
    on: string,
  ): Promise<OverThere | null> {
    const last = said.get(folder);
    if (!last || "why" in last) return last ?? null;
    const { at, id } = last;
    if (!id || id === on) return { at, fresh: 0 };
    // a commit this computer has not got: there is something new, and nobody can say how much
    const known = await answer("cat-file", "-e", `${id}^{commit}`);
    return { at, fresh: known === null ? null : await count(id, "--not", "HEAD") };
  }

  async function stand(repository: Meant): Promise<Standing> {
    const now = await look(repository);
    const there = await overThere(repository, now.on);
    return {
      branch: now.branch && now.branch !== now.first ? now.branch : null,
      last: now.on || null,
      toCommit: now.changed,
      files: now.files,
      toPush: now.toPush,
      there,
    };
  }

  /** Being asked now, by the repository's folder: asked again meanwhile, it is the same question. */
  const asking = new Map<string, Promise<void>>();

  /** Asks GitHub where its branch of this name stands; nothing is written into the repository. */
  function askThere(repository: Meant): Promise<void> {
    const { folder } = repository;
    const now = asking.get(folder) ?? askOnce(repository).finally(() => void asking.delete(folder));
    asking.set(folder, now);
    return now;
  }

  async function askOnce(repository: Meant): Promise<void> {
    const { branch, upstream } = await look(repository);
    const name = upstream.replace(/^origin\//, "") || branch;
    const answer = await far(() =>
      repository.askFar(["ls-remote", "origin", name ? `refs/heads/${name}` : "HEAD"], {
        signal: AbortSignal.timeout(PATIENCE_MS),
      }),
    );
    const at = Date.now();
    if (answer.code === 0) said.set(repository.folder, { at, id: answer.out.split(/\s/)[0] ?? "" });
    else
      said.set(repository.folder, {
        at,
        why: answer.code === null ? "offline" : whyNot(answer.said),
      });
  }

  async function newest(repository: Meant, signal: AbortSignal): Promise<void> {
    const asked = await far(() =>
      repository.ask(["fetch", "--no-recurse-submodules", "origin"], { signal }),
    );
    if (signal.aborted) throw new NotFetched("stopped");
    if (asked.code !== 0) throw new NotFetched(whyNot(asked.said));
    const { upstream } = await look(repository);
    // on a branch GitHub does not know there is nothing to get into the folder
    if (!upstream) return;
    // not stopped any more: what it writes into the folder is whole
    const done = await repository.ask([
      ...["merge", "--ff-only", "--no-autostash"],
      // a file git leaves out is the person's own all the same: one of that name from GitHub does not write over it
      ...["--no-overwrite-ignore", "@{upstream}"],
    ]);
    if (done.code === 0) return;
    if (/would be overwritten|not uptodate|local changes/i.test(done.said))
      throw new NotFetched("in-the-way");
    if (/fast-forward|diverg/i.test(done.said)) throw new NotFetched("apart");
    console.error(done.said);
    throw new NotFetched("git");
  }

  async function commitsOf({ answer, count }: Meant): Promise<Pick<Inside, "commits" | "count">> {
    const [log, all, waiting] = await Promise.all([
      answer(...LOG, "--max-count=6", "HEAD", "--"),
      count("HEAD"),
      answer("rev-list", "--max-count=1000", "HEAD", "--not", "--remotes=origin", "--"),
    ]);
    const waits = new Set(waiting?.split("\n"));
    return { commits: commitsFrom(log ?? "", (id) => waits.has(id)), count: all };
  }

  async function readmeOf(folder: string): Promise<Inside["readme"]> {
    const name = (await readdir(folder))
      .filter((n) => isSafeName(n) && /^readme(?:\.(?:md|markdown|txt))?$/i.test(n))
      .sort((a, b) => Number(/\.md$/i.test(b)) - Number(/\.md$/i.test(a)))[0];
    if (!name) return null;
    try {
      const full = await within(folder, name);
      if (!(await stat(full)).isFile()) return null;
      return { name, text: textOf(await readFile(full)).slice(0, README_MOST) };
    } catch {
      return null; // no text, or not in the repository
    }
  }

  return {
    /** How it stands, as far as this computer knows. */
    stand: async (home: string, name: string) => stand(await meant(home, name)),

    /** The same, GitHub asked first. */
    async ask(home: string, name: string): Promise<Standing> {
      const repository = await meant(home, name);
      await askThere(repository);
      return stand(repository);
    },

    async inside(home: string, name: string): Promise<Inside> {
      const repository = await meant(home, name);
      const [commits, reads, readme] = await Promise.all([
        commitsOf(repository),
        startReads(home, repository.folder),
        readmeOf(repository.folder),
      ]);
      return { ...commits, ...reads, readme };
    },

    /** Gets what is new on GitHub into the repository, where nothing of the person's own is in the way; never joins two sides that both went on. */
    async newest(home: string, name: string): Promise<Standing> {
      const repository = await meant(home, name);
      if (getting.has(repository.folder)) throw new NotFetched("busy");
      const stop = new AbortController();
      const ended = newest(repository, stop.signal);
      getting.set(repository.folder, { stop, ended });
      try {
        await ended;
      } finally {
        getting.delete(repository.folder);
        await askThere(repository).catch(() => undefined);
      }
      return stand(repository);
    },

    /** Ends what is still being got, and waits until its folders are whole. */
    async stop(): Promise<void> {
      const all = [...getting.values()];
      for (const one of all) one.stop.abort();
      await Promise.allSettled(all.map((one) => one.ended));
    },
    busy: () => getting.size > 0,

    /** Its folder, and its page on GitHub: for the computer's own programs to open. */
    async folder(home: string, name: string): Promise<string> {
      return (await meant(home, name)).folder;
    },
  };
}
