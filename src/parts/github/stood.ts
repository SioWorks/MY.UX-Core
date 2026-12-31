import {
  type GitHubResult,
  HOME_ITSELF,
  type PartGitHub,
  type Repositories,
  type Standing,
} from "@myux/kit";
import { isNew } from "./words";

// HOW EACH REPOSITORY STOOD when it was last looked at. The page, the deck and the count at the tab all
// want to know it; whoever looks, looks for all of them. One look starts git several times.

/** An answer, or the question still on its way, and when it was asked. */
type Look = {
  asked: number;
  said: Promise<GitHubResult<Standing>>;
  told: GitHubResult<Standing> | null;
};
/** By the home and the repository: the same name in another home is another repository. */
const looks = new Map<string, Look>();
const keyOf = (home: string, name: string) => `${home} ${name}`;

const hearing = new Set<() => void>();
/** Hears whenever one stands otherwise than it did. Returns the way to stop. */
export function onStood(hear: () => void): () => void {
  hearing.add(hear);
  return () => void hearing.delete(hear);
}

/** What was said of something, to be held against another; `at`, the hour it was asked, is no difference. */
const inShort = (said: unknown) =>
  JSON.stringify(said, (key, value) => (key === "at" ? undefined : value));
/** What stood, where the new answer says the same: then nothing is drawn anew for it. */
export const kept = <T>(was: T, now: T): T => (inShort(was) === inShort(now) ? was : now);

function put(key: string, look: Look): void {
  const was = looks.get(key)?.told;
  looks.set(key, look);
  if (look.told && inShort(was) !== inShort(look.told)) for (const hear of hearing) hear();
}

/**
 * How one stands, told by something else than a look: a commit just made. When the folder was seen for it
 * is not known, so it will do for nobody who asks later; `asked`, where it is.
 */
export function tell(home: string, name: string, told: GitHubResult<Standing>, asked = 0): void {
  put(keyOf(home, name), { asked, said: Promise.resolve(told), told });
}

/** Looks at one; or gives what was answered to somebody who asked `since` then. */
export function lookAt(
  github: Pick<PartGitHub, "stand">,
  home: string,
  name: string,
  since: number,
): Promise<GitHubResult<Standing>> {
  const key = keyOf(home, name);
  const had = looks.get(key);
  if (had && had.asked >= since) return had.said;
  const look: Look = { asked: Date.now(), said: github.stand(name), told: had?.told ?? null };
  look.said = look.said.then((told) => {
    const last = looks.get(key);
    // something was done there while it was looked at: what is known since then counts
    if (last !== look) return last?.said ?? told;
    put(key, { ...look, told });
    return told;
  });
  looks.set(key, look);
  return look.said;
}

/**
 * Has GitHub asked too. How the folder stands was seen somewhere on the way there and back: where it was
 * looked at meanwhile, nobody can say which of the two is the newer, and it is looked at once more.
 */
export async function askAt(
  github: Pick<PartGitHub, "ask" | "stand">,
  home: string,
  name: string,
): Promise<GitHubResult<Standing>> {
  const key = keyOf(home, name);
  const before = looks.get(key);
  const asked = Date.now();
  const told = await github.ask(name);
  if (looks.get(key) !== before) return lookAt(github, home, name, Number.POSITIVE_INFINITY);
  tell(home, name, told, asked);
  return told;
}

/** What waits in all repositories together, and in how many. */
export type InAll = { where: number; files: number; commits: number; fresh: boolean };

/** Those whose files are here, the home itself among them. */
export const hereIn = ({ home, repositories }: Pick<Repositories, "home" | "repositories">) => [
  ...(home ? [HOME_ITSELF] : []),
  ...repositories.filter((p) => p.here).map((p) => p.name),
];

/** What waits in these, as they stood last; one nobody has looked at yet, or could, counts for nothing. */
export function inAll(home: string, names: readonly string[]): InAll {
  const all: InAll = { where: 0, files: 0, commits: 0, fresh: false };
  for (const name of names) {
    const told = looks.get(keyOf(home, name))?.told;
    if (!told?.ok) continue;
    const { toCommit, toPush } = told.value;
    const fresh = isNew(told.value);
    if (toCommit || toPush || fresh) all.where += 1;
    all.files += toCommit;
    all.commits += toPush;
    all.fresh ||= fresh;
  }
  return all;
}
