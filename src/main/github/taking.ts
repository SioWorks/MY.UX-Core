import {
  type FileChange,
  type FileLines,
  type GitHubRefusal,
  type OnGitHub,
  onGitHub,
  type Proposal,
  type Proposals,
} from "../../shared/github";
import { gitHere } from "../programs/git";
import { aroundIt, askProgram, type Said } from "../programs/programs";
import { linkOf, NotFetched } from "./fetching";
import {
  askGh,
  CHECKS,
  type Checked,
  checksIn,
  ghHere,
  SAID_TO_GH,
  toGitHub,
  whyNotTold,
} from "./github";
import { linesIn } from "./looking";

// WHAT OTHERS MADE, TAKEN IN on GitHub: what an AI or a person proposes there — GitHub's pull
// requests — looked at, taken in or turned down; and what is new in the original of a fork, brought
// into the person's copy. All of it changes the repository on GitHub, none of it the one here: that
// gets it like anything else that is new there. Taken in is what was looked at, and nothing that
// came to it meanwhile.

const QUESTION = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    viewerPermission
    mergeCommitAllowed
    squashMergeAllowed
    defaultBranchRef { name }
    pullRequests(states: OPEN, first: 20, orderBy: { field: CREATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number title body createdAt isDraft viewerDidAuthor viewerCanClose
        author { login }
        baseRefName headRefOid mergeable mergeStateStatus
        additions deletions changedFiles
        files(first: 100) { nodes { path additions deletions changeType } }
        commits(last: 1) { totalCount nodes { commit { ${CHECKS} } } }
      }
    }
  }
}`;

type Answer = {
  data?: {
    repository?: {
      viewerPermission: string | null;
      mergeCommitAllowed: boolean;
      squashMergeAllowed: boolean;
      defaultBranchRef: { name: string } | null;
      pullRequests: {
        totalCount: number;
        nodes: ({
          number: number;
          title: string;
          body: string;
          createdAt: string;
          isDraft: boolean;
          viewerDidAuthor: boolean;
          viewerCanClose: boolean;
          author: { login: string } | null;
          baseRefName: string;
          headRefOid: string;
          mergeable: string;
          mergeStateStatus: string;
          additions: number;
          deletions: number;
          changedFiles: number;
          files: {
            nodes: ({
              path: string;
              additions: number;
              deletions: number;
              changeType: string;
            } | null)[];
          } | null;
          commits: { totalCount: number; nodes: ({ commit: Checked } | null)[] };
        } | null)[];
      };
    } | null;
  };
};

/** The most of its own words that are told of one. */
const LONGEST = 8000;

/** How GitHub is to join what is taken in: with all its commits where the repository lets it, else as one, else laid on top. */
type Way = "merge" | "squash" | "rebase";

/** GitHub's answer, read: what is proposed, the newest first; what of each goes back to GitHub. Null for no answer. */
export function readProposals(answer: string): { proposals: Proposals; way: Way } | null {
  let said: NonNullable<Answer["data"]>["repository"];
  try {
    said = (JSON.parse(answer) as Answer).data?.repository;
  } catch {
    return null;
  }
  if (!said) return null;
  const mayWrite = /^(?:ADMIN|MAINTAIN|WRITE)$/.test(said.viewerPermission ?? "");
  const first = said.defaultBranchRef?.name;
  const all = said.pullRequests.nodes.flatMap((p): Proposal[] => {
    if (!p) return [];
    const files = (p.files?.nodes ?? []).flatMap((f): FileChange[] =>
      f
        ? [
            {
              path: f.path,
              kind:
                f.changeType === "ADDED" ? "new" : f.changeType === "DELETED" ? "gone" : "changed",
              lines: { new: f.additions, gone: f.deletions },
            },
          ]
        : [],
    );
    return [
      {
        number: p.number,
        title: p.title,
        words: p.body.length > LONGEST ? `${p.body.slice(0, LONGEST)}…` : p.body,
        who: p.viewerDidAuthor ? "me" : (p.author?.login ?? null),
        when: p.createdAt,
        branch: p.baseRefName === first ? null : p.baseRefName,
        upTo: p.headRefOid,
        commits: p.commits.totalCount,
        files,
        count: p.changedFiles,
        lines: { new: p.additions, gone: p.deletions },
        checks: checksIn(p.commits.nodes.at(-1)?.commit),
        holds: p.isDraft
          ? "draft"
          : p.mergeable === "CONFLICTING" || p.mergeStateStatus === "DIRTY"
            ? "conflict"
            : /^(?:BLOCKED|BEHIND)$/.test(p.mergeStateStatus)
              ? "rules"
              : p.mergeable === "UNKNOWN"
                ? "unknown"
                : null,
        mayTake: mayWrite,
        mayTurnDown: mayWrite || p.viewerCanClose,
      },
    ];
  });
  return {
    proposals: { all, more: said.pullRequests.totalCount - all.length },
    way: said.mergeCommitAllowed ? "merge" : said.squashMergeAllowed ? "squash" : "rebase",
  };
}

/** Why GitHub did not take something in, turn it down or bring it over, from its own words. */
export function whyNotTaken(said: Pick<Said, "code" | "said">): GitHubRefusal {
  const why = whyNotTold(said);
  if (why !== "odd") return why;
  const words = said.said;
  if (/\bworkflow/i.test(words) && /refus|scope|permission/i.test(words)) return "workflow";
  // something was added to it, or it was taken in or turned down by somebody else
  if (/was modified|already (?:merged|closed)|HTTP 422/i.test(words)) return "went-on";
  if (/draft/i.test(words)) return "draft";
  if (/required|review|protected|rule|not allowed/i.test(words)) return "rules";
  if (/not mergeable|conflict|HTTP 409/i.test(words)) return "not-fitting";
  if (/HTTP 40[34]|not accessible|admin rights/i.test(words)) return "no-right";
  return why;
}

const FORK = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef { name }
    parent { nameWithOwner }
  }
}`;

function readFork(answer: string): { branch: string } | null {
  type Fork = { defaultBranchRef: { name: string } | null; parent: object | null } | null;
  try {
    const it = (JSON.parse(answer) as { data?: { repository?: Fork } }).data?.repository;
    return it?.parent && it.defaultBranchRef ? { branch: it.defaultBranchRef.name } : null;
  } catch {
    return null;
  }
}

/** A page of changed files, as GitHub hands them on; and how many pages are looked through. */
const PAGE = 100;
const PAGES = 3;
const PATIENCE_MS = 40_000;

type Changed = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
};

/** What changed in a file: GitHub leaves the lines out of what is no text, and of what is very long. */
function linesOf({ status, additions, deletions, patch }: Changed): FileLines {
  if (patch !== undefined) return { what: "text", ...linesIn(patch) };
  if (additions + deletions > 0) return { what: "too-large", was: null, now: null };
  // only its name is another, or there is nothing in it
  return status === "renamed"
    ? { what: "text", places: [], more: 0 }
    : { what: "no-text", was: null, now: null };
}

export function keepTaking(findGh = ghHere, ask = askGh, program = askProgram, findGit = gitHere) {
  const hear = toGitHub(findGh, ask);
  /** What was told last of each repository: only of that anything is taken in or turned down. */
  const told = new Map<string, { proposals: Proposals; way: Way }>();
  /** Those turned down here: GitHub tells of them no more, and they can still be taken back. */
  const down = new Set<string>();
  /** The files of the one looked into last, by what stands in it. */
  let looked: { of: string; files: Promise<Map<string, FileLines>> } | null = null;

  async function repositoryOf(home: string, name: string): Promise<OnGitHub> {
    const repository = onGitHub((await linkOf(home, name, findGit)) ?? "");
    if (!repository) throw new NotFetched("missing");
    return repository;
  }

  async function known(home: string, name: string, number: number) {
    const repository = await repositoryOf(home, name);
    const last = told.get(repository.link);
    const proposal = last?.proposals.all.find((p) => p.number === number);
    if (!last || !proposal) throw new NotFetched("missing");
    return { repository, proposal, way: last.way };
  }

  /** One request to GitHub about this repository: how, what of it, and what is said with it. */
  async function send(
    { owner, name }: OnGitHub,
    how: "GET" | "PUT" | "PATCH" | "POST",
    what: string,
    said: Record<string, string> = {},
  ): Promise<string> {
    const gh = await findGh();
    if (!gh) throw new NotFetched("no-gh");
    const answer = await program(
      gh,
      [
        ...["api", "--method", how, "--hostname", "github.com", `repos/${owner}/${name}/${what}`],
        ...Object.entries(said).flatMap(([key, value]) => ["-f", `${key}=${value}`]),
      ],
      { signal: AbortSignal.timeout(PATIENCE_MS), env: aroundIt(SAID_TO_GH) },
    );
    if (answer.code === 0) return answer.out;
    const why = whyNotTaken(answer);
    if (why === "odd") console.error(answer.said);
    throw new NotFetched(why);
  }

  async function filesOf(repository: OnGitHub, number: number): Promise<Map<string, FileLines>> {
    const files = new Map<string, FileLines>();
    for (let page = 1; page <= PAGES; page++) {
      const out = await send(
        repository,
        "GET",
        `pulls/${number}/files?per_page=${PAGE}&page=${page}`,
      );
      let these: Changed[];
      try {
        these = JSON.parse(out) as Changed[];
      } catch {
        throw new NotFetched("odd");
      }
      for (const file of these) files.set(file.filename, linesOf(file));
      if (these.length < PAGE) break;
    }
    return files;
  }

  return {
    /** What is proposed for a repository of the home, asked now. */
    async proposals(home: string, name: string): Promise<Proposals> {
      const repository = await repositoryOf(home, name);
      const { owner } = repository;
      const heard = await hear(
        { query: QUESTION, said: { owner, name: repository.name } },
        readProposals,
        true,
      );
      if ("why" in heard) throw new NotFetched(heard.why);
      told.set(repository.link, heard);
      return heard.proposals;
    },

    /** What one would change in a file, line by line. */
    async lines(home: string, name: string, number: number, file: string): Promise<FileLines> {
      const { repository, proposal } = await known(home, name, number);
      const of = `${repository.link} ${number} ${proposal.upTo}`;
      if (looked?.of !== of) {
        const files = filesOf(repository, number);
        looked = { of, files };
        // one that was not told is asked for again
        files.catch(() => {
          if (looked?.files === files) looked = null;
        });
      }
      const lines = (await looked.files).get(file);
      if (!lines) throw new NotFetched("too-far");
      return lines;
    },

    /** Has GitHub take one in, up to the commit the person was shown: with something added since, it is refused, here where it was told already, or by GitHub. */
    async takeIn(home: string, name: string, number: number, upTo: string): Promise<void> {
      const { repository, proposal, way } = await known(home, name, number);
      if (proposal.upTo !== upTo) throw new NotFetched("went-on");
      await send(repository, "PUT", `pulls/${number}/merge`, {
        sha: proposal.upTo,
        merge_method: way,
      });
    },

    /** Turns one down, or, with `back`, takes that back: GitHub keeps what was proposed. */
    async turnDown(home: string, name: string, number: number, back: boolean): Promise<void> {
      const repository = back
        ? await repositoryOf(home, name)
        : (await known(home, name, number)).repository;
      const it = `${repository.link} ${number}`;
      if (back && !down.has(it)) throw new NotFetched("missing");
      await send(repository, "PATCH", `pulls/${number}`, { state: back ? "open" : "closed" });
      if (back) down.delete(it);
      else down.add(it);
    },

    /** The page of one. */
    async page(home: string, name: string, number: number): Promise<string> {
      const { repository } = await known(home, name, number);
      return `${repository.link}/pull/${number}`;
    },

    /** Has GitHub bring what is new in the original into the person's copy there. */
    async fromOriginal(home: string, name: string): Promise<void> {
      const repository = await repositoryOf(home, name);
      const { owner } = repository;
      const fork = await hear({ query: FORK, said: { owner, name: repository.name } }, readFork);
      if ("why" in fork) throw new NotFetched(fork.why);
      await send(repository, "POST", "merge-upstream", { branch: fork.branch });
    },
  };
}
