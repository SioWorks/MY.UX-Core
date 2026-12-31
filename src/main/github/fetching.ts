import { randomUUID } from "node:crypto";
import { lstat, readdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import {
  type Coming,
  GITHUB,
  GITHUB_LIST,
  type GitHubRefusal,
  HOME_ITSELF,
  type OnGitHub,
  onGitHub,
  type Repositories,
  type Repository,
  sameRepository,
} from "../../shared/github";
import { clashes, isSafeName, Refused, textOf, versionOf, within } from "../disk/guard";
import { moveHeld, swapIn } from "../disk/swap";
import { askGit, gitHere } from "../programs/git";
import { inTurn } from "../programs/programs";
import { LIST_FORMAT, makeGitHubRoom } from "./room";

// A REPOSITORY FETCHED from its link: git brings it into a folder at the side, and only when all of
// it is here does it move into its place and onto the list. So a repository is there whole or not at
// all; what is left at the side by a computer that went out is cleared away at the next start.

/** Why a repository did not come, thrown inside the engine. */
export class NotFetched extends Error {
  constructor(readonly reason: GitHubRefusal) {
    super(reason);
  }
}

/** The folder at the side, while a repository comes: hidden, so that nothing takes it for one. */
const ASIDE = /^\.[0-9a-f]{8}\.myux-coming$/;
const asideName = () => `.${randomUUID().slice(0, 8)}.myux-coming`;

const clear = (folder: string) =>
  rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });

/** Clears away what an earlier start left half fetched. */
export async function clearAside(home: string): Promise<void> {
  const room = await within(home, GITHUB).catch(() => null);
  if (!room) return;
  for (const name of await readdir(room).catch(() => []))
    if (ASIDE.test(name)) await clear(path.join(room, name));
}

type Listed = { name: string; link: string; followed: boolean };
type List = { text: string; version: string; raw: Record<string, unknown>; entries: unknown[] };

/** A line of the list this MY.UX can use; one it cannot stays in the file, and is not shown. */
const listed = (entry: unknown): Listed | null => {
  const { name, link, followed } = (entry ?? {}) as Partial<Listed>;
  return typeof name === "string" && isSafeName(name) && typeof link === "string" && onGitHub(link)
    ? { name, link, followed: followed === true }
    : null;
};
export const repositoriesOf = (list: List) =>
  list.entries.map(listed).filter((e): e is Listed => e !== null);

export async function readList(home: string): Promise<List | null> {
  // no list, or not even its folder: nothing was added yet
  const bytes = await within(home, GITHUB_LIST)
    .then((file) => readFile(file))
    .catch((error) => {
      if (error instanceof Refused && error.reason === "missing") return null;
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    });
  if (!bytes) return null;
  try {
    const text = textOf(bytes);
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (Array.isArray(raw?.repositories) && Number(raw.format) <= LIST_FORMAT)
      return { text, version: versionOf(bytes), raw, entries: raw.repositories };
  } catch {
    // no text, or no JSON
  }
  throw new NotFetched("list");
}

/** Writes the list anew with other entries; everything else it holds stays. Changed meanwhile, it is refused. */
async function writeList(home: string, change: (entries: unknown[]) => unknown[]): Promise<void> {
  const was = await readList(home);
  if (!was) throw new Refused("missing");
  const next = `${JSON.stringify({ ...was.raw, repositories: change(was.entries) }, null, 2)}\n`;
  const file = await within(home, GITHUB_LIST);
  await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, next, {
    still: async () => {
      if (versionOf(await readFile(file)) !== was.version) throw new Refused("changed");
    },
  });
}

const isFolder = (home: string, name: string) =>
  within(home, `${GITHUB}/${name}`)
    .then(stat)
    .then(
      (s) => s.isDirectory(),
      () => false,
    );

/** Where a folder's own git says it came from; null when it has none. Asked of that file alone, or git would answer for what is around the folder. */
export async function originOf(git: string, folder: string): Promise<string | null> {
  const own = path.join(folder, ".git", "config");
  const { code, out } = await askGit(git, ["config", "--file", own, "--get", "remote.origin.url"]);
  return code === 0 ? out.trim() : null;
}

/**
 * Settings by which git starts a program that came along with a folder, reads more of them from
 * elsewhere, or writes outside of that folder. A clone brings none of them; a folder put here by hand
 * may. The hooks it names and its watcher are switched off for every call as it is.
 */
const STARTS =
  /^(?:filter\..+\.(?:clean|smudge|process)|core\.(?:sshcommand|gitproxy|alternaterefscommand|worktree)|credential\.(?:.+\.)?helper|gpg\.(?:.+\.)?program|include(?:if\..+)?\.path|remote\..+\.(?:uploadpack|receivepack|vcs)|protocol\.(?:.+\.)?allow)$/is;
/** What Git LFS itself sets for its large files: the program of that name on this computer, and nothing beside it. */
const LFS = /^git[- ]lfs (?:clean|smudge|filter-process)(?: --skip)?(?: -- %f)?$/;

/** Refuses a folder whose own git would start something, or whose git lies elsewhere. Its settings are read as files, which starts nothing. */
export async function startsNothing(git: string, folder: string): Promise<void> {
  const its = await lstat(path.join(folder, ".git")).catch(() => null);
  if (its && !its.isDirectory()) throw new NotFetched("own-programs");
  for (const file of ["config", "config.worktree"]) {
    const own = path.join(folder, ".git", file);
    if (!(await lstat(own).catch(() => null))) continue;
    const { code, out } = await askGit(git, ["config", "--file", own, "--list", "-z"]);
    if (code !== 0) throw new NotFetched("git");
    for (const entry of out.split("\0")) {
      const at = entry.indexOf("\n");
      const [name, value] = at < 0 ? [entry, ""] : [entry.slice(0, at), entry.slice(at + 1)];
      if (STARTS.test(name) && !(name.startsWith("filter.lfs.") && LFS.test(value)))
        throw new NotFetched("own-programs");
    }
  }
}

/** Whether a folder in `github/` holds this repository already. */
const holds = async (git: string, folder: string, wanted: OnGitHub) =>
  sameRepository((await originOf(git, folder)) ?? "", wanted.link);

/** The home as a repository of its own on GitHub; null where it is none. */
const homeOnGitHub = async (git: string, home: string) =>
  onGitHub((await originOf(git, home)) ?? "");

/** Where a repository of this name on the home's list leads, or the home itself; null for any other name. */
export async function linkOf(
  home: string,
  name: string,
  findGit: typeof gitHere,
): Promise<string | null> {
  if (name === HOME_ITSELF) {
    const git = await findGit();
    return (git && (await homeOnGitHub(git, home))?.link) || null;
  }
  const list = await readList(home);
  return (list && repositoriesOf(list).find((p) => p.name === name)?.link) || null;
}

const key = (name: string) => name.normalize("NFC").toLowerCase();

/**
 * The folder a repository gets: its own name; where that is taken, or is none every system can hold,
 * its owner's before it. `there`: the folder holds it already, and only the list does not know.
 */
async function placeFor(
  home: string,
  git: string | null,
  wanted: OnGitHub,
  list: Listed[],
): Promise<{ name: string; there: boolean }> {
  const known = list.find((p) => sameRepository(p.link, wanted.link));
  if (known) {
    if (await isFolder(home, known.name)) throw new NotFetched("listed");
    return { name: known.name, there: false };
  }
  const room = await within(home, GITHUB);
  const neighbours = await readdir(room);
  const names = [wanted.name, `${wanted.owner}-${wanted.name}`].filter(isSafeName);
  for (const name of names) {
    if (list.some((p) => key(p.name) === key(name))) continue;
    const near = neighbours.find((n) => key(n) === key(name));
    if (!near) return { name, there: false };
    if (git && (await holds(git, path.join(room, near), wanted))) {
      await startsNothing(git, path.join(room, near));
      return { name: near, there: true };
    }
  }
  throw new Refused(names.length ? "exists" : "name");
}

/** Why git brought nothing, read from its own words. */
export function whyNot(said: string): GitHubRefusal {
  if (/Permission denied \(|Authentication failed|Invalid username|error: 401/i.test(said))
    return "sign-in";
  if (/No space left|not enough space|Permission denied|could not create/i.test(said))
    return "computer";
  if (/invalid path|Filename too long|unable to checkout/i.test(said)) return "files";
  if (
    /could not read (?:Username|Password)|prompts disabled|not found|not appear to be a git|error: 40[34]/i.test(
      said,
    )
  )
    return "not-found";
  if (
    /unable to access|resolve host|connect|timed out|too slow|early EOF|hung up|RPC failed|remote end|error: 5\d\d/i.test(
      said,
    )
  )
    return "offline";
  return "git";
}

/** Where git is, from the words it says on the way; null for words that say nothing of it. */
export function stepOf(words: string): Pick<Coming, "step" | "percent"> | null {
  const [, what, percent] =
    [...words.matchAll(/(Receiving objects|Resolving deltas|Updating files):\s+(\d+)%/g)].at(-1) ??
    [];
  if (!what) return null;
  const receiving = what === "Receiving objects" && percent !== "100";
  return receiving
    ? { step: "receiving", percent: Number(percent) }
    : { step: "unpacking", percent: 100 };
}

/** The repositories of the home: what stands, and the one on its way. `tell` is given every change; `findGit` finds this computer's git. */
export function keepRepositories(tell: (now: Repositories) => void, findGit = gitHere) {
  let going: { coming: Coming; stop: AbortController; ended: Promise<unknown> } | null = null;
  let failed: Repositories["failed"] = null;
  /** The list is read and written by one at a time: two at once would each find it changed by the other. */
  const alone = inTurn(1);
  let asked = 0;

  async function all(home: string): Promise<Repositories> {
    const list = await readList(home);
    const itself = await linkOf(home, HOME_ITSELF, findGit);
    const repositories = await Promise.all(
      (list ? repositoriesOf(list) : []).map(async (p): Promise<Repository> => {
        const here = await isFolder(home, p.name);
        return { ...p, here, followed: p.followed && !here };
      }),
    );
    return {
      home: itself ? { name: path.basename(home), link: itself } : null,
      repositories,
      coming: going?.coming ?? null,
      failed,
    };
  }

  /** Tells how they stand now; an answer overtaken by a newer one is not told. */
  async function announce(home: string): Promise<void> {
    const mine = ++asked;
    const now = await all(home).catch(() => null);
    if (now && mine === asked) tell(now);
  }

  /** Puts a repository on the list, once; one that was only followed is fetched from now on, in its place. */
  const putOnList = (home: string, name: string, link: string): Promise<void> =>
    alone(async () => {
      const list = await readList(home);
      const on = list && repositoriesOf(list).find((p) => sameRepository(p.link, link));
      if (on && !on.followed) return;
      await writeList(home, (entries) =>
        on
          ? entries.map((e) =>
              listed(e)?.name === on.name ? { ...(e as Listed), followed: undefined } : e,
            )
          : [...entries, { name, link }],
      );
    });

  /** The home itself is no repository of its own list. */
  async function notTheHome(git: string, home: string, wanted: OnGitHub): Promise<void> {
    if (sameRepository((await homeOnGitHub(git, home))?.link ?? "", wanted.link))
      throw new NotFetched("home-itself");
  }

  async function bring(home: string, wanted: OnGitHub, signal: AbortSignal): Promise<void> {
    await makeGitHubRoom(home);
    const list = await readList(home);
    const git = await findGit();
    if (!git) throw new NotFetched("no-git");
    await notTheHome(git, home, wanted);
    const place = await placeFor(home, git, wanted, list ? repositoriesOf(list) : []);
    const room = await within(home, GITHUB);
    const full = path.join(room, place.name);
    const aside = path.join(room, asideName());
    let told = "";
    const now = async (next: Partial<Coming>) => {
      if (!going) return;
      going.coming = { ...going.coming, ...next };
      const mark = `${going.coming.name} ${going.coming.step} ${going.coming.percent}`;
      if (mark === told) return;
      told = mark;
      await announce(home);
    };
    // told before git begins: a small one is here sooner than that is said, and a window that never
    // heard of it setting out keeps the field open, still busy with it, and the next link goes lost
    await now({ name: place.name });
    if (place.there) return putOnList(home, place.name, wanted.link);

    let stands = aside;
    try {
      const { code, said } = await askGit(
        git,
        [
          "clone",
          "--progress",
          // its own files alone: another repository it points into is a repository of its own
          "--no-recurse-submodules",
          "--origin",
          "origin",
          "--",
          `${wanted.link}.git`,
          aside,
        ],
        {
          signal,
          hear: (words) => {
            const step = stepOf(words);
            if (step) void now(step);
          },
        },
      );
      if (signal.aborted) throw new NotFetched("stopped");
      if (code !== 0) {
        const reason = whyNot(said);
        if (reason === "git") console.error(said);
        throw new NotFetched(reason);
      }
      if (clashes(place.name, await readdir(room))) throw new Refused("same-name");
      await moveHeld(aside, full, {
        still: async () => {
          if (await lstat(full).catch(() => null)) throw new Refused("exists");
        },
      });
      stands = full;
      await putOnList(home, place.name, wanted.link);
    } catch (error) {
      await clear(stands);
      throw error;
    }
  }

  return {
    all,
    putOnList: async (home: string, name: string, link: string): Promise<void> => {
      await putOnList(home, name, link);
      await announce(home);
    },

    /** Fetches the repository a pasted link names; one on the list that is not here comes back to its place. */
    async fetch(home: string, pasted: string): Promise<Repositories> {
      if (going) throw new NotFetched("busy");
      const wanted = onGitHub(pasted);
      if (!wanted) throw new NotFetched("no-link");
      failed = null;
      const stop = new AbortController();
      const work = bring(home, wanted, stop.signal);
      const { name, link } = wanted;
      going = { coming: { name, link, step: "asking", percent: 0 }, stop, ended: work };
      try {
        await work;
      } catch (error) {
        const reason =
          error instanceof NotFetched || error instanceof Refused ? error.reason : "computer";
        if (reason === "computer") console.error(error);
        if (reason !== "stopped") failed = { link, reason };
        throw new NotFetched(reason);
      } finally {
        going = null;
        await announce(home);
      }
      return all(home);
    },

    /** Puts a repository on the page without its files; one whose files are here already is put on the list as it stands. */
    async follow(home: string, pasted: string): Promise<Repositories> {
      const wanted = onGitHub(pasted);
      if (!wanted) throw new NotFetched("no-link");
      await alone(async () => {
        await makeGitHubRoom(home);
        const git = await findGit();
        if (git) await notTheHome(git, home, wanted);
        const was = await readList(home);
        const list = was ? repositoriesOf(was) : [];
        if (list.some((p) => sameRepository(p.link, wanted.link))) throw new NotFetched("listed");
        const { name, there } = await placeFor(home, git, wanted, list);
        const entry = { name, link: wanted.link, ...(!there && { followed: true }) };
        await writeList(home, (entries) => [...entries, entry]);
      });
      await announce(home);
      return all(home);
    },

    /** Stops the one on its way, and waits until nothing of it is left; one that did not come is let go of. */
    async stop(): Promise<void> {
      failed = null;
      going?.stop.abort();
      await going?.ended.catch(() => undefined);
    },

    /** Whether one is on its way. */
    busy: () => going !== null,

    /** Takes one out of the home: its folder into the computer's bin, by `trash`, and then off the list. Refused, all of it stays. */
    async takeOut(
      home: string,
      name: string,
      trash: (full: string) => Promise<void>,
    ): Promise<Repositories> {
      if (going?.coming.name === name) throw new NotFetched("busy");
      const list = await readList(home);
      // the home itself is none of them, and lies in no folder here
      if (!list || !repositoriesOf(list).some((r) => r.name === name))
        throw new NotFetched("missing");
      const folder = await within(home, `${GITHUB}/${name}`);
      // a shortcut would take along what it leads to
      if (!(await lstat(folder).catch(() => null))?.isDirectory()) throw new NotFetched("missing");
      await trash(folder).catch((error) => {
        console.error(error);
        throw new NotFetched("bin");
      });
      return this.forget(home, name);
    },

    /** Takes a repository off the list; only one whose folder is not here, so nothing goes with it. */
    async forget(home: string, name: string): Promise<Repositories> {
      if (going?.coming.name === name) throw new NotFetched("busy");
      if (await isFolder(home, name)) throw new NotFetched("listed");
      await alone(() =>
        writeList(home, (entries) => entries.filter((e) => listed(e)?.name !== name)),
      );
      await announce(home);
      return all(home);
    },
  };
}
