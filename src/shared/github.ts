// WHERE THE REPOSITORIES STAND IN A HOME: a folder for each in `github/`, each a git repository of
// its own; the list of what the person added in `parts/github/`, which travels with the home.
// The names, for the engine and the window alike; and what a link to GitHub names.

import type { Refusal } from "./bridge";

/** The folder that holds the repositories, a folder for each. */
export const GITHUB = "github";

/** The list of what was added: what makes the repositories findable again on another computer. */
export const GITHUB_LIST = "parts/github/github.json";

/** The line in the home's `.gitignore`: the home's own git leaves the repositories to theirs. */
export const APART_LINE = `/${GITHUB}/`;

/** What an AI is told of that folder, in the person's own voice: a line of the list in AGENTS.md that says what lies where. */
export const GITHUB_LINE = `- \`${GITHUB}/\` — my repositories from GitHub, each with a git of its own. Read its own rules before you work in it, and commit there, not in this home.`;

/** The line it stands under in that list. */
export const BESIDE_GITHUB = "`parts/`";

/** Whether a file tells an AI of that folder, in whatever words by now. */
export const tellsOfGitHub = (text: string) => new RegExp(`\`/?${GITHUB}/\``).test(text);

/** What of the repositories' room a home holds. */
export type GitHubRoom = {
  folder: boolean;
  list: boolean;
  /** Whether the home's own git leaves `github/` out; null while the home is in no git. */
  apart: boolean | null;
};

/** A repository on GitHub, as a link names it: whose it is, what it is called, and the one way its link is kept. */
export type OnGitHub = { owner: string; name: string; link: string };

const OWNER = /^[a-z\d][\w-]{0,38}$/i;
const NAME = /^[\w.-]{1,100}$/;

/**
 * The repository a pasted link names, or null when it names none: the address of its page or of any
 * page in it, the ones behind GitHub's green button, whole or without its beginning. Whatever else
 * the link carries — a name and a password before the address among it — is left behind.
 */
export function onGitHub(pasted: string): OnGitHub | null {
  const said = pasted
    .trim()
    .replace(/^(?:git clone|gh repo clone)\s+/, "")
    .replace(/^<(.*)>$/, "$1");
  if (/\s/.test(said)) return null;
  const at =
    /^(?:(?:https?|ssh|git):\/\/)?(?:[^/@]*@)?(?:www\.)?github\.com(?::(?:22|80|443))?[/:](.+)$/i.exec(
      said,
    )?.[1] ?? (/^[^/:@]+\/[^/:@]+$/.test(said) ? said : null);
  const [owner = "", second = ""] = at?.split(/[?#]/)[0]?.split("/") ?? [];
  const name = second.replace(/\.git$/i, "");
  if (!OWNER.test(owner) || !NAME.test(name) || /^\.{1,2}$/.test(name)) return null;
  return { owner, name, link: `https://github.com/${owner}/${name}` };
}

/** Whether two links lead to the same repository; GitHub tells no capitals apart. */
export const sameRepository = (a: string, b: string) =>
  (onGitHub(a)?.link ?? a).toLowerCase() === (onGitHub(b)?.link ?? b).toLowerCase();

/** A repository on the home's list. */
export type Repository = {
  /** Its folder in `github/`. */
  name: string;
  link: string;
  /** Whether that folder is there; a home copied to another computer has the list alone. */
  here: boolean;
  /** Only followed: on the page as GitHub knows it, without files. One whose files came all the same is here. */
  followed: boolean;
};

/** The home itself, asked about like a repository, under a name none can have: no folder of a repository begins with a dot. */
export const HOME_ITSELF = ".";

/** A repository on its way into the home. */
export type Coming = {
  name: string;
  link: string;
  /** GitHub asked; its files coming, so much of them; and laid out in their folders. */
  step: "asking" | "receiving" | "unpacking";
  /** Of what is received, as git counts it. */
  percent: number;
};

/** Why a repository did not come. */
export type GitHubRefusal =
  | Refusal
  | "no-link" // the words pasted name no repository on GitHub
  | "listed" // on the list and here already
  | "home-itself" // the home's own repository: it is here, and would lie in itself a second time
  | "busy" // another is on its way
  | "no-git" // this computer has no git
  | "not-found" // GitHub shows none there: no such repository, or a private one and no right to it
  | "sign-in" // GitHub does not take the sign-in git has
  | "offline" // not reached, or the line broke off
  | "files" // this computer cannot hold some of its files' names
  | "stopped" // by the person
  | "list" // the list is not one this MY.UX can read
  | "own-programs" // the folder's own git would start programs that came along with it, or leads out of it
  | "no-history" // the folder holds no git repository
  | "apart" // each side has commits the other does not
  | "in-the-way" // files changed here would be written over
  | "no-gh" // this computer has no gh, GitHub's own program
  | "gh-sign-in" // nobody is signed in to GitHub in gh, or not any more
  | "limit" // GitHub was asked too often
  | "code-late" // the one-time code was not typed in time
  | "code-refused" // on GitHub's page the person said no
  | "bad-name" // no name GitHub takes
  | "name-taken" // the person has one of that name there
  | "still-runs" // GitHub is still at work on that version's checks
  | "no-lines" // GitHub has nothing of what a check wrote, or not any more
  | "not-again" // GitHub does not run that check a second time
  | "went-on" // something was added to what was looked at, or it is taken in or turned down already
  | "draft" // whoever proposes it is not done yet
  | "rules" // the repository's own rules want more first
  | "not-fitting" // both sides changed the same places
  | "too-far" // a file beyond those that are looked through
  | "bad-version" // no name a version can have
  | "version-taken" // a version, or a tag, of that name is there, made of something else
  | "key-inside" // the words for a version hold something like a key
  | "odd" // GitHub's answer is not one MY.UX can read
  | "midway" // a merge, or commits laid anew, is only half done there
  | "at-work" // another program is at work in the repository's git
  | "no-branch" // the repository stands on no branch: a commit would be lost
  | "who" // git was never told whose commits these are
  | "no-words" // a commit without a word of what it is
  | "nothing" // nothing is left to commit, or to push
  | "pushed" // a commit GitHub has already is not taken back
  | "joined" // nor one that joins two sides
  | "too-many" // more files than anybody looks through
  | "too-heavy" // a file larger than GitHub takes
  | "elsewhere" // its git pushes to another place than it comes from
  | "behind" // GitHub went on: a push would write over what is new there
  | "no-right" // this computer's sign-in may read there, not write
  | "protected" // GitHub's own rules for that branch
  | "github-key" // GitHub found a key in it
  | "large-files" // files kept apart from git, whose own program brings them there
  | "workflow" // the sign-in may not change what GitHub runs
  | "git"; // git said no, and MY.UX does not know why

/** The repositories as they stand: the home itself, where it is one; the list, the one on its way, and the last that did not come, until it is let go of. */
export type Repositories = {
  /** Null where the home has no git of its own that goes to GitHub. */
  home: { name: string; link: string } | null;
  repositories: Repository[];
  coming: Coming | null;
  failed: { link: string; reason: GitHubRefusal } | null;
};

export type GitHubResult<T> = { ok: true; value: T } | { ok: false; reason: GitHubRefusal };

/** What GitHub has, when it was last asked: so many commits this computer does not have — null, when it is only known that there are some — or why it did not say. */
export type OverThere = { at: number } & (
  | { fresh: number | null; why?: undefined }
  | { why: GitHubRefusal }
);

/** How a repository stands: what waits in it, and what waits for it on GitHub. */
export type Standing = {
  /** The branch it is on, where it is another than the one GitHub shows first; null otherwise. */
  branch: string | null;
  /** The last commit there, by its number: another one, and something was done here, whether it waits or not. Null before the first. */
  last: string | null;
  /** Files changed, new or gone since the last commit; the first of them, by name. */
  toCommit: number;
  files: string[];
  /** Commits, on any branch, that no branch of GitHub has. */
  toPush: number;
  /** Null, until GitHub was asked. */
  there: OverThere | null;
};

/** One commit, by its first line; `waits`: GitHub does not have it. */
export type Commit = { id: string; when: string; who: string; words: string; waits: boolean };

/** Who reads a file at the start, of the AIs that start in the repository. */
export type ReadBy = "claude" | "every" | "not-claude";

/** A file an AI that starts in the repository reads before anything, in its order. */
export type StartRead = { path: string; by: ReadBy; there: boolean };

/** A repository, opened. */
export type Inside = {
  commits: Commit[];
  /** How many there are on this branch. */
  count: number;
  /** What Claude reads of the home the repository lies in: its rules, before the repository's own. */
  home: string[];
  reads: StartRead[];
  /** Its README, its beginning where it is long. */
  readme: { name: string; text: string } | null;
};

export type CheckState = "passed" | "failed" | "running" | "left-out";

/** A check of the version GitHub shows first, by itself. */
export type Check = {
  /** What it is asked for by. */
  id: string;
  name: string;
  state: CheckState;
  /** The workflow it belongs to, where GitHub runs it itself: only of such a one the lines can be read, and only such a one runs again. */
  of: string | null;
  /** When it was done; while it runs, when it began. */
  when: string | null;
  /** So many seconds. */
  took: number | null;
  /** One after the other: those after the one that runs wait for it. */
  steps: { name: string; state: CheckState | "waits"; took: number | null }[];
  /** What it says of itself: what it found wrong, the first few; or its one sentence. */
  words: string[];
};

/** All of them, the failed ones first; and the commit they are of. */
export type Checks = { commit: { id: string; words: string; when: string }; all: Check[] };

/** A line a check wrote, and whether it tells of something wrong; or so many that are left out there. */
export type CheckLine = { text: string; tells: boolean } | { out: number };

/** Why a check failed: the step it failed at, what that ran, and what it wrote from where it went wrong. */
export type WhyFailed = { step: string | null; ran: string | null; lines: CheckLine[] };

/** Where a repository is out in the world. */
export type Live = {
  /** Its address as people say it. */
  name: string;
  /** Since when the version there is; null when GitHub only knows the address. */
  since: string | null;
  /** Whether that is the version GitHub shows first. */
  newest: boolean | null;
  /** A newer one, on its way there or stopped before it. */
  next: "running" | "failed" | null;
};

/** What GitHub knows of a repository beside its commits. */
export type AboutGitHub = {
  /** What it is, in its own words; empty, when it says nothing. */
  words: string;
  isPrivate: boolean;
  /** Whether the person runs it there. */
  isMine: boolean;
  /** The repository it was forked from. */
  original: {
    /** "owner/name". */
    name: string;
    /** How many commits it has that this one lacks; null where GitHub cannot compare them. */
    fresh: number | null;
    /** The last three of them, the newest first. */
    commits: { words: string; when: string }[];
    /** Whether GitHub can bring them into this one, and the person may have it do so. */
    brings: boolean;
  } | null;
  /** When something was last pushed to it. */
  changed: string | null;
  /** Of the version GitHub shows first; null when it has none. */
  checks: {
    state: Exclude<CheckState, "left-out">;
    all: { name: string; state: CheckState }[];
  } | null;
  /** How many changes others propose for it. */
  requests: number;
  live: Live | null;
  /** The last three, the newest first. */
  releases: { name: string; when: string }[];
};

/** What of a repository the computer's own browser may be asked to open. */
export type PageOf = "repository" | "live" | "release" | "original" | "news";

/** A repository of GitHub to choose from: the person's own, one they forked, one they follow, which there is to give it a star. */
export type Offer = {
  kind: "mine" | "forked" | "followed";
  name: string;
  /** Whose it is, where it is not the person's own name. */
  owner: string | null;
  link: string;
  /** What it is, in its own words; empty, when it says nothing. */
  words: string;
  isPrivate: boolean;
  /** Put to rest on GitHub: read, and not changed any more. */
  atRest: boolean;
  /** The repository it was forked from, "owner/name", where GitHub says so. */
  copyOf: string | null;
  /** When something was last pushed to it; null for one nothing ever was. */
  changed: string | null;
  /** Its last release. */
  version: string | null;
};

/** All there is to choose from; `more`: the kinds GitHub has more of than MY.UX asks for. */
export type Offers = { all: Offer[]; more: Offer["kind"][] };

/** A file that waits to be committed. */
export type FileChange = {
  path: string;
  kind: "new" | "changed" | "gone";
  /** A repository of its own that lies in this one: git would keep a pointer to it, and none of its files. */
  itsOwn?: true;
  /** How many lines come and go; not given for one that is no text, or too large to be looked through. */
  lines?: { new: number; gone: number };
};

/** One line of a file, as it stands before and after a change. */
export type Line = { kind: "same" | "new" | "gone"; text: string };

/** A place in a file where something changed, with the lines around it; `was` and `now`: the number its first line has before and after. */
export type Place = { was: number; now: number; lines: Line[] };

/** What changed in a file. `more`: so many lines of it are not told, for it is long. */
export type FileLines =
  | { what: "text"; places: Place[]; more: number }
  | { what: "no-text" | "too-large"; was: number | null; now: number | null };

/** A page of a repository's history: from the commit it was read from, so many further on. */
export type History = { from: string; commits: Commit[]; more: boolean };

/** What one commit did: all its words, and its files. */
export type InCommit = { words: string; files: FileChange[] };

/** A commit taken back: how the repository stands, and the words it had. */
export type TakenBack = { standing: Standing; words: string };

export type ToCommit = {
  files: FileChange[];
  /** The repository, or the person's git, has checks of its own at a commit; MY.UX runs none of them. */
  checks: boolean;
};

/** A change somebody proposes on GitHub, an AI or a person: a pull request, as it is called there. */
export type Proposal = {
  number: number;
  title: string;
  /** What it says of itself, in Markdown. */
  words: string;
  /** Whose it is, as GitHub calls them: "me", for the person's own; null for somebody who is not there any more. */
  who: string | null;
  when: string;
  /** The branch it goes into, where that is another than the one GitHub shows first. */
  branch: string | null;
  /** The newest of its commits: it and what stands before it is what was told. */
  upTo: string;
  commits: number;
  /** Its files, the first hundred; how many there are; and how many lines come and go in all of them. */
  files: FileChange[];
  count: number;
  lines: { new: number; gone: number };
  checks: AboutGitHub["checks"];
  /** Why it cannot be taken in now: it is a draft, does not fit any more, the repository's rules want more; or GitHub does not know yet. */
  holds: "draft" | "conflict" | "rules" | "unknown" | null;
  /** Whether the person may do so. */
  mayTake: boolean;
  mayTurnDown: boolean;
};

/** What is proposed, the newest first; `more`: so many are not told. */
export type Proposals = { all: Proposal[]; more: number };

/** A version, published or laid ready. */
export type Release = {
  id: number;
  tag: string;
  /** What it is called; mostly its tag. */
  name: string;
  /** When it was published; a draft, when it was begun. */
  when: string;
  draft: boolean;
  /** Published as a first look, not as the version for everybody. */
  early: boolean;
  /** What is new in it, in Markdown. */
  words: string;
};

/** The versions of a repository, the newest first, and what a next one would be. */
export type Releases = {
  all: Release[];
  /** So many older ones are not told. */
  more: number;
  /** What a version published now is made of: the commit GitHub shows first; null where nothing is there yet. */
  upTo: { id: string; words: string; when: string } | null;
  /** The last one published, by its tag. */
  after: string | null;
  /** What came since then: how many commits, null where GitHub cannot say, and the last hundred, the newest first. */
  count: number | null;
  commits: { words: string; when: string }[];
  /** The number a next one would have; empty where the last one's is none. */
  next: string;
  mayPublish: boolean;
};

/** A version to be published, or to be laid ready; `id`: a draft it is written over. */
export type ToPublish = { id: number | null; tag: string; words: string; draft: boolean };

/** The last twelve months on GitHub: how much was done, and on which day; `level` from 0 to 4, against the person's own other days. */
export type Year = { count: number; days: { day: string; count: number; level: number }[] };

/** What waits to be pushed on the branch the repository is on. */
export type ToPush = {
  /** Where it goes: "owner/name", and the branch. */
  to: string;
  branch: string;
  /** Whether that is the branch GitHub shows first. */
  first: boolean;
  /** Whether GitHub has that branch yet. */
  known: boolean;
  /** The last of them, the newest first; and how many there are. */
  commits: Commit[];
  count: number;
  /** The newest: it and what stands before it goes, and nothing made meanwhile. */
  upTo: string;
  /** Commits that wait on other branches, and stay. */
  others: number;
  /** The same as at a commit: checks of its own that MY.UX does not run. */
  checks: boolean;
};

/** What a push was shown to take along, and where to: it goes just so, or not at all. */
export type Shown = Pick<ToPush, "to" | "branch" | "upTo">;

/** Something that looks like a key or a password, in a line that is new; `shown` is only how it begins. */
export type Find = { path: string; line: number | null; what: string; shown: string };

/** What holds a commit or a push back until the person has seen it. */
export type Held = { mark: string; count: number; finds: Find[] };

/** A commit made, or a push gone through — or held back, and nothing done. */
export type Sent = { held: Held } | { held: null; standing: Standing };

/** Whoever is signed in to GitHub in gh; or what is missing: the program, or anybody in it. */
export type Who = { who: string; missing: null } | { who: null; missing: "no-gh" | "gh-sign-in" };

/** Somebody signed in: as GitHub calls them; `plain`: this computer has no safe, and gh keeps the sign-in in a plain file. */
export type SignedIn = { who: string; plain: boolean };

/** A folder among the repositories that is on no list; `link`, where its git leads to GitHub already. */
export type Loose = { name: string; link: string | null };

/** What a repository is to be: its name, what it is, who may see it; and the folder it is for, or none. */
export type NewRepository = {
  name: string;
  words: string;
  isPublic: boolean;
  folder: string | null;
};
