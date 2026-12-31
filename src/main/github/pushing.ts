import path from "node:path";
import {
  type GitHubRefusal,
  type Held,
  onGitHub,
  type Shown,
  type ToPush,
} from "../../shared/github";
import { gitHere } from "../programs/git";
import { NotFetched, whyNot } from "./fetching";
import { type Meant, repositoryAt } from "./repository";
import { lookForKeys, PATCH } from "./secrets";
import { commitsFrom, LOG } from "./standing";
import { branchOf, hasHook, must } from "./waiting";

// A PUSH: the commits the person was shown, to the place and the branch they were shown, and nothing
// made meanwhile. What goes out is looked through for keys first, every commit of it, whoever made
// it: one taken out again later is still in there. It is never forced: where GitHub went on, it
// says no, and so does MY.UX.

/** The most commits named one by one. */
const MOST = 20;

/** Why GitHub did not take it, from git's words and GitHub's own. */
export function whyNotPushed(said: string): GitHubRefusal {
  if (/GH013|GH009|repository rule violations/i.test(said) && /secret/i.test(said))
    return "github-key";
  if (/GH001|exceeds GitHub's file size limit/i.test(said)) return "too-heavy";
  if (/GH008|LFS object/i.test(said)) return "large-files";
  if (/without [`'"]?workflows?[`'"]? (?:scope|permission)/i.test(said)) return "workflow";
  if (/GH006|GH013|protected branch|repository rule violations/i.test(said)) return "protected";
  if (/fetch first|non-fast-forward|stale info|cannot lock ref/i.test(said)) return "behind";
  if (
    /Permission to .+ denied|Write access to repository not granted|error: 403|archived so it is read-only|read-only/i.test(
      said,
    )
  )
    return "no-right";
  return whyNot(said);
}

/** The pushes of the home's repositories. */
export function keepPushing(findGit = gitHere) {
  const meant = repositoryAt(findGit);
  /** Those on their way, by the repository's folder. */
  const going = new Map<string, { stop: AbortController; ended: Promise<unknown> }>();

  /** Where a push would go: read from the repository's own git, which may have been pointed elsewhere since. */
  async function placeOf(repository: Meant): Promise<string> {
    const own = path.join(repository.folder, ".git", "config");
    const all = async (what: string) =>
      ((await repository.answer("config", "--file", own, "--get-all", what)) ?? "")
        .split("\n")
        .filter(Boolean);
    const from = await all("remote.origin.url");
    const to = await all("remote.origin.pushurl");
    const places = new Set((to.length ? to : from).map((url) => onGitHub(url)?.link.toLowerCase()));
    const [one] = from.map(onGitHub);
    if (!one || places.size !== 1 || !places.has(one.link.toLowerCase()))
      throw new NotFetched("elsewhere");
    return `${one.owner}/${one.name}`;
  }

  /** What is not there yet: nothing any branch of GitHub's has, as this computer knows them. */
  const NOT_THERE = ["--not", "--remotes=origin"];

  async function outgoing(repository: Meant): Promise<ToPush> {
    const ref = await branchOf(repository);
    const branch = ref.replace(/^refs\/heads\//, "");
    const to = await placeOf(repository);
    const [head, shown, known, count, all, log, checks] = await Promise.all([
      repository.answer("rev-parse", "-q", "--verify", "HEAD"),
      repository.answer("symbolic-ref", "--short", "refs/remotes/origin/HEAD"),
      repository.answer("rev-parse", "-q", "--verify", `refs/remotes/origin/${branch}`),
      repository.count("HEAD", ...NOT_THERE),
      repository.count("HEAD", "--branches", ...NOT_THERE),
      repository.answer(...LOG, `--max-count=${MOST}`, "HEAD", ...NOT_THERE, "--"),
      hasHook(repository, "pre-push"),
    ]);
    const first = shown?.trim().replace(/^origin\//, "");
    return {
      to,
      branch,
      first: first ? first === branch : /^(?:main|master)$/.test(branch),
      known: known !== null,
      commits: commitsFrom(log ?? "", () => true),
      count,
      upTo: head?.trim() ?? "",
      others: all - count,
      checks,
    };
  }

  async function heldBack(repository: Meant, upTo: string): Promise<Held | null> {
    const ids = await must(repository, ["rev-list", upTo, ...NOT_THERE, "--"]);
    if (!ids) throw new NotFetched("nothing");
    const look = lookForKeys();
    // -c: of a commit that joins two sides, what neither of them had
    await must(repository, [...PATCH, "-c", "--unified=0", "--stdin"], {
      input: ids,
      take: look.take,
    });
    return look.end();
  }

  async function send(
    repository: Meant,
    { to, branch, upTo }: Shown,
    seen: string | null,
    signal: AbortSignal,
  ): Promise<Held | null> {
    const ref = await branchOf(repository);
    const place = await placeOf(repository);
    // somebody at work here may have gone to another branch since, and the same commits with them: to
    // the first one they would go out into the world, and that was not shown
    if (place !== to || ref !== `refs/heads/${branch}`) throw new NotFetched("changed");
    // what was shown must still be what the branch holds; what was made since stays here
    const holds = await repository.answer("merge-base", "--is-ancestor", upTo, "HEAD");
    if (holds === null) throw new NotFetched("changed");
    const held = await heldBack(repository, upTo);
    if (held && held.mark !== seen) return held;
    if (signal.aborted) throw new NotFetched("stopped");
    const { code, out, said } = await repository.askFar(
      [
        ...["push", "--porcelain", "--no-verify", "--no-follow-tags", "--recurse-submodules=no"],
        ...["origin", `${upTo}:${ref}`],
      ],
      { signal },
    );
    if (code === 0) return null;
    if (signal.aborted) throw new NotFetched("stopped");
    const why = whyNotPushed(`${out}\n${said}`);
    if (why === "git") console.error(out, said);
    throw new NotFetched(why);
  }

  return {
    /** What a push would take along, and where to. */
    outgoing: async (home: string, name: string) => outgoing(await meant(home, name)),

    /** Pushes what was shown, where it was shown to go. Answers with what holds it back, if something looks like a key; `seen` is the mark of what the person has seen of that and lets through. */
    async push(
      home: string,
      name: string,
      shown: Shown,
      seen: string | null,
    ): Promise<Held | null> {
      if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(shown.upTo)) throw new NotFetched("changed");
      const repository = await meant(home, name);
      if (going.has(repository.folder)) throw new NotFetched("at-work");
      const stop = new AbortController();
      const ended = send(repository, shown, seen, stop.signal);
      going.set(repository.folder, { stop, ended });
      try {
        return await ended;
      } finally {
        going.delete(repository.folder);
      }
    },

    /** Ends those on their way: what GitHub has not got whole it does not take. */
    async stop(): Promise<void> {
      const all = [...going.values()];
      for (const one of all) one.stop.abort();
      await Promise.allSettled(all.map((one) => one.ended));
    },
    busy: () => going.size > 0,
  };
}
