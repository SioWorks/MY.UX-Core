import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { FileChange } from "../../shared/github";
import type { Aside } from "../programs/git";
import type { Asking } from "../programs/programs";
import { NotFetched } from "./fetching";
import type { Meant } from "./repository";

// WHAT WAITS IN A REPOSITORY to be committed: its files as they stand, and the same laid out at
// the side the way a commit would hold them. To look at them, and to make a commit of them.

/** What waits to be committed, from `git status --porcelain=v2 -z --no-renames --untracked-files=all`. `midway`: a file both sides changed waits to be settled. */
export function changesOf(said: string): { files: FileChange[]; midway: boolean } {
  const files = new Map<string, FileChange>();
  let midway = false;
  for (const line of said.split("\0")) {
    if (line.startsWith("u ")) midway = true;
    if (line.startsWith("? ")) {
      const name = line.slice(2);
      // a folder in git's list of files is a repository of its own
      if (name.endsWith("/"))
        files.set(name, { path: name.slice(0, -1), kind: "new", itsOwn: true });
      // taken out of git's care, and here all the same: git has it, and so has the folder
      else files.set(name, { path: name, kind: files.has(name) ? "changed" : "new" });
    }
    if (!line.startsWith("1 ")) continue;
    const [, , sub = "", was = "", , now = ""] = line.split(" ");
    const name = line.split(" ").slice(8).join(" ");
    const had = !/^0+$/.test(was);
    const has = !/^0+$/.test(now);
    if (!had && !has) continue;
    files.set(name, {
      path: name,
      kind: had ? (has ? "changed" : "gone") : "new",
      ...(sub.startsWith("S") && { itsOwn: true as const }),
    });
  }
  return { files: [...files.values()], midway };
}

/** What stands in git's folder while something is only half done there: a merge, commits laid anew. */
const HALF_DONE = ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply"];

export const isThere = (full: string) =>
  stat(full).then(
    () => true,
    () => false,
  );

/** Asks git, and takes its no for a no. */
export async function must(
  repository: Meant,
  args: string[],
  asking?: Asking & { aside?: Aside },
): Promise<string> {
  const { code, out, said } = await repository.ask(args, asking);
  if (code === 0) return out;
  console.error(said);
  throw new NotFetched("git");
}

/** The repository's own folder of git's; none, where it is no repository. */
export async function gitOf(repository: Meant): Promise<string> {
  if (!(await isThere(path.join(repository.folder, ".git")))) throw new NotFetched("no-history");
  return (await must(repository, ["rev-parse", "--absolute-git-dir"])).trim();
}

/** Whether a repository, or the person's settings, has checks git would run at this moment, which MY.UX does not. */
export async function hasHook(repository: Meant, ...names: string[]): Promise<boolean> {
  const said = await repository.answer(
    "config",
    "-z",
    "--show-origin",
    "--get-all",
    "core.hooksPath",
  );
  const parts = (said ?? "").split("\0");
  // where each stands, then what it says; MY.UX's own word comes from the command line
  let own: string | null = null;
  for (let i = 0; i + 1 < parts.length; i += 2)
    if (!parts[i]?.startsWith("command line")) own = parts[i + 1] ?? null;
  const common = await repository.answer("rev-parse", "--git-common-dir");
  const folder = own
    ? path.resolve(repository.folder, own.replace(/^~(?=\/)/, process.env.HOME ?? "~"))
    : path.resolve(repository.folder, common?.trim() ?? ".git", "hooks");
  const there = await Promise.all(names.map((name) => isThere(path.join(folder, name))));
  return there.includes(true);
}

/** The branch it is on, by its whole name; none, where it is on none. */
export async function branchOf(repository: Meant): Promise<string> {
  const ref = (await repository.answer("symbolic-ref", "-q", "HEAD"))?.trim();
  if (!ref) throw new NotFetched("no-branch");
  return ref;
}

/** What waits in a repository; refused while a merge there is only half done. */
export async function waitingIn(repository: Meant): Promise<FileChange[]> {
  const own = await gitOf(repository);
  for (const name of HALF_DONE)
    if (await isThere(path.join(own, name))) throw new NotFetched("midway");
  const { files, midway } = changesOf(
    await must(repository, [
      ...["status", "--porcelain=v2", "-z"],
      ...["--no-renames", "--untracked-files=all"],
    ]),
  );
  if (midway) throw new NotFetched("midway");
  return files;
}

/** The files named, as they wait now; one that does not wait any more has changed under the person's eyes. */
export async function chosenOf(repository: Meant, paths: string[]): Promise<FileChange[]> {
  const files = await waitingIn(repository);
  const wanted = new Set(paths);
  const found = files.filter((f) => wanted.has(f.path) && !f.itsOwn);
  if (!wanted.size) throw new NotFetched("nothing");
  if (found.length !== wanted.size) throw new NotFetched("changed");
  return found;
}

/** What is laid out: the commit it would stand on, the files before and after, and the way to ask git about them. */
export type LaidOut = { head: string | null; before: string; tree: string; aside: Aside };

/**
 * Lays the files out at the side as a commit would hold them, for as long as `work` needs them.
 * `keep`: in the repository's own store, for a commit to be made of them. Else all of it goes
 * again, and nothing of it is ever in the repository.
 */
export async function laidOut<T>(
  repository: Meant,
  files: FileChange[],
  keep: boolean,
  work: (its: LaidOut) => Promise<T>,
): Promise<T> {
  const folder = await mkdtemp(path.join(tmpdir(), "my-ux-commit-"));
  try {
    const aside: Aside = { index: path.join(folder, "index") };
    if (!keep) {
      const own = path.join(folder, "store");
      await mkdir(own);
      const theirs = await must(repository, ["rev-parse", "--git-path", "objects"]);
      aside.store = { own, theirs: path.resolve(repository.folder, theirs.trim()) };
    }
    const head = (await repository.answer("rev-parse", "-q", "--verify", "HEAD"))?.trim() || null;
    const names = (kinds: FileChange["kind"][]) =>
      files.flatMap((f) => (kinds.includes(f.kind) ? [`${f.path}\0`] : [])).join("");
    if (head) await must(repository, ["read-tree", head], { aside });
    const gone = names(["gone"]);
    if (gone)
      await must(repository, ["update-index", "--force-remove", "-z", "--stdin"], {
        aside,
        input: gone,
      });
    const here = names(["new", "changed"]);
    if (here) {
      const added = await repository.ask(
        ["add", "-f", "--pathspec-from-file=-", "--pathspec-file-nul"],
        { aside, input: here },
      );
      if (added.code !== 0) {
        console.error(added.said);
        throw new NotFetched(/did not match any/i.test(added.said) ? "changed" : "git");
      }
    }
    const tree = (await must(repository, ["write-tree"], { aside })).trim();
    const before = await treeOf(repository, head);
    return await work({ head, before, tree, aside });
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  }
}

/** All files of a commit, as git names them together; none, before the first commit. */
export const treeOf = async (repository: Meant, commit: string | null): Promise<string> =>
  (
    await must(
      repository,
      commit ? ["rev-parse", `${commit}^{tree}`] : ["hash-object", "-t", "tree", "--stdin"],
    )
  ).trim();
