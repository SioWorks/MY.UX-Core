import {
  type AboutGitHub,
  type CheckState,
  type GitHubRefusal,
  type Live,
  type OnGitHub,
  onGitHub,
  type PageOf,
} from "../../shared/github";
import { gitHere } from "../programs/git";
import {
  type Asking,
  aroundIt,
  askProgram,
  inTurn,
  programHere,
  type Said,
} from "../programs/programs";
import { linkOf, NotFetched } from "./fetching";

// WHAT GITHUB KNOWS OF A REPOSITORY beside its commits: what it is, whether its checks passed, the
// version that is live, its releases, and of a fork what is new in its original. Asked through
// GitHub's own program, gh, with the sign-in it holds: MY.UX never sees it. Every question only
// reads.

/** What is asked of a commit's checks. */
export const CHECKS = `statusCheckRollup {
  state
  contexts(first: 50) {
    nodes {
      ... on CheckRun { name status conclusion }
      ... on StatusContext { context state }
    }
  }
}`;

const QUESTION = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    description
    homepageUrl
    isPrivate
    viewerCanAdminister
    pushedAt
    parent { nameWithOwner defaultBranchRef { name } }
    defaultBranchRef {
      name
      target {
        ... on Commit {
          oid
          ${CHECKS}
        }
      }
    }
    pullRequests(states: OPEN) { totalCount }
    releases(first: 5, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { name tagName publishedAt isDraft url }
    }
    deployments(first: 30, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { environment commitOid latestStatus { state environmentUrl createdAt } }
    }
  }
}`;

/** GitHub's own program on this computer, by its whole path; null when there is none. */
export const ghHere = () => programHere("gh");

/** Said to gh whenever it is started: it asks nothing nobody can answer, and speaks plainly. */
export const SAID_TO_GH = {
  GH_PROMPT_DISABLED: "1",
  GH_NO_UPDATE_NOTIFIER: "1",
  NO_COLOR: "1",
};

/** What GitHub is asked: a question, in words of MY.UX's own, and what goes into it, handed over beside them. */
export type Asked = { query: string; said: Record<string, string> };

/** Asks GitHub through gh. */
export function askGh(gh: string, { query, said }: Asked, asking: Asking = {}): Promise<Said> {
  return askProgram(
    gh,
    [
      ...["api", "graphql", "--hostname", "github.com"],
      ...Object.entries({ ...said, query }).flatMap(([name, value]) => ["-f", `${name}=${value}`]),
    ],
    {
      ...asking,
      env: aroundIt(SAID_TO_GH),
    },
  );
}

/** Why GitHub told nothing, from the way gh ended and its words. */
export function whyNotTold({ code, said }: Pick<Said, "code" | "said">): GitHubRefusal {
  // its own number for: nobody is signed in
  if (code === 4 || /HTTP 401|Bad credentials/i.test(said)) return "gh-sign-in";
  if (/Could not resolve to a Repository/i.test(said)) return "not-found";
  if (/rate limit|HTTP 429/i.test(said)) return "limit";
  if (code === null || /connect|dial tcp|no such host|timeout|timed out|HTTP 5\d\d|EOF/i.test(said))
    return "offline";
  return "odd";
}

/** A commit, with what GitHub says of its checks. */
export type Checked = {
  oid?: string;
  statusCheckRollup?: {
    state: string;
    contexts: {
      nodes: ({
        name?: string;
        status?: string;
        conclusion?: string | null;
        context?: string;
        state?: string;
      } | null)[];
    };
  } | null;
};

type Answer = {
  data?: {
    repository?: {
      description: string | null;
      homepageUrl: string | null;
      isPrivate: boolean;
      viewerCanAdminister: boolean;
      pushedAt: string | null;
      parent: { nameWithOwner: string; defaultBranchRef: { name: string } | null } | null;
      defaultBranchRef: {
        name: string;
        target: Checked | null;
      } | null;
      pullRequests: { totalCount: number };
      releases: {
        nodes: {
          name: string | null;
          tagName: string;
          publishedAt: string | null;
          isDraft: boolean;
          url: string;
        }[];
      };
      deployments: {
        nodes: {
          environment: string | null;
          commitOid: string;
          latestStatus: { state: string; environmentUrl: string | null; createdAt: string } | null;
        }[];
      };
    } | null;
  };
};

/** GitHub's many words for how a check stands, in ours. */
export const stateOf = (word: string | null | undefined): CheckState => {
  if (word === "SUCCESS") return "passed";
  if (word === "NEUTRAL" || word === "SKIPPED" || word === "STALE") return "left-out";
  if (!word || /^(?:PENDING|EXPECTED|QUEUED|IN_PROGRESS|WAITING|REQUESTED)$/.test(word))
    return "running";
  return "failed";
};

/** How the checks of a commit went, all in all and each by its name; null for one without. */
export function checksIn(commit: Checked | null | undefined): AboutGitHub["checks"] {
  const rollup = commit?.statusCheckRollup;
  if (!rollup) return null;
  const overall = stateOf(rollup.state);
  return {
    state: overall === "left-out" ? "passed" : overall,
    all: rollup.contexts.nodes.flatMap((c) =>
      c
        ? [
            {
              name: c.name ?? c.context ?? "",
              // a run says when it is done, and then how; the other kind has one word for both
              state: stateOf(
                c.status && c.status !== "COMPLETED" ? null : (c.conclusion ?? c.state),
              ),
            },
          ]
        : [],
    ),
  };
}

/** An address people open, or null: a repository may say anything of itself. */
export const address = (said: string | null | undefined): URL | null => {
  const url = said ? URL.parse(/^[a-z]+:\/\//i.test(said) ? said : `https://${said}`) : null;
  return url && /^https?:$/.test(url.protocol) ? url : null;
};

/** Where a repository is out for everybody: not where a change is only looked at first. */
const isOut = (environment: string | null) =>
  /^(?:production|github-pages)\b/i.test(environment ?? "");

/** The addresses that go with what GitHub said: kept in the engine, which alone opens them. */
export type Places = Record<Exclude<PageOf, "repository">, string | null>;
export const isPlace = (of: unknown): of is keyof Places =>
  ["live", "release", "original", "news"].includes(of as string);

/** Where a fork is held against its original: "owner:branch"; null where the original has no branch to show. */
export const againstOf = (
  parent: { nameWithOwner: string; defaultBranchRef: { name: string } | null } | null,
): string | null =>
  parent?.defaultBranchRef
    ? `${parent.nameWithOwner.split("/")[0]}:${parent.defaultBranchRef.name}`
    : null;

/** A branch in an address: its own strokes stay. */
const inAddress = (branch: string) => branch.split("/").map(encodeURIComponent).join("/");

/** What GitHub's answer says; null when it is none. `against`: where a fork is held against its original. */
export function readAbout(
  answer: string,
): { about: AboutGitHub; places: Places; against: string | null } | null {
  let said: NonNullable<Answer["data"]>["repository"];
  try {
    said = (JSON.parse(answer) as Answer).data?.repository;
  } catch {
    return null;
  }
  if (!said) return null;
  const head = said.defaultBranchRef?.target;

  const out = said.deployments.nodes.filter((d) => isOut(d.environment));
  const at = out.findIndex((d) => d.latestStatus?.state === "SUCCESS");
  const stands = out[at];
  // one begun since, and not there yet; one taken back counts for nothing
  const since = out
    .slice(0, at < 0 ? out.length : at)
    .find((d) => !/^(?:INACTIVE|ABANDONED|DESTROYED)$/.test(d.latestStatus?.state ?? ""));
  const next = since ? stateOf(since.latestStatus?.state) : null;
  const home = address(said.homepageUrl) ?? address(stands?.latestStatus?.environmentUrl);
  const live: Live | null =
    home || stands
      ? {
          name: home
            ? home.host.replace(/^www\./, "") + home.pathname.replace(/\/$/, "")
            : (stands?.environment ?? ""),
          since: stands?.latestStatus?.createdAt ?? null,
          newest: stands ? stands.commitOid === head?.oid : null,
          next: next === "running" || next === "failed" ? next : null,
        }
      : null;

  const releases = said.releases.nodes.filter((r) => !r.isDraft && r.publishedAt);
  const [last] = releases;
  const original = said.parent && onGitHub(`https://github.com/${said.parent.nameWithOwner}`);
  const against = original && againstOf(said.parent);
  const branch = said.defaultBranchRef?.name;
  return {
    about: {
      words: said.description ?? "",
      isPrivate: said.isPrivate,
      isMine: said.viewerCanAdminister,
      original: original && {
        name: `${original.owner}/${original.name}`,
        fresh: null,
        commits: [],
        // GitHub brings over what stands on a branch of the same name
        brings: said.viewerCanAdminister && branch === said.parent?.defaultBranchRef?.name,
      },
      changed: said.pushedAt,
      checks: checksIn(head),
      requests: said.pullRequests.totalCount,
      live,
      releases: releases
        .slice(0, 3)
        .map((r) => ({ name: r.name || r.tagName, when: r.publishedAt ?? "" })),
    },
    places: {
      live: home?.href ?? null,
      release: address(last?.url)?.href ?? null,
      original: original?.link ?? null,
      news:
        against && branch
          ? `/compare/${inAddress(branch)}...${against.split(":")[0]}:${inAddress(against.slice(against.indexOf(":") + 1))}`
          : null,
    },
    against,
  };
}

/** A fork, and the place in its original it is held against: "owner:branch". */
export type Copy = { fork: OnGitHub; against: string };

/** What an original has that its fork lacks: how many commits, and the last three, the newest first. */
export type News = { fresh: number; commits: { words: string; when: string }[] };

/** What is new in the originals of these forks, all in one question: what names them goes beside it. */
export function askNews(copies: Copy[]): Asked {
  const wants = copies.map((_, i) => `$o${i}: String!, $n${i}: String!, $a${i}: String!`);
  const asks = copies.map(
    (_, i) => `r${i}: repository(owner: $o${i}, name: $n${i}) {
      defaultBranchRef {
        compare(headRef: $a${i}) {
          aheadBy
          commits(last: 3) { nodes { messageHeadline committedDate } }
        }
      }
    }`,
  );
  return {
    query: `query(${wants.join(", ")}) { ${asks.join(" ")} }`,
    said: Object.fromEntries(
      copies.flatMap(({ fork, against }, i) => [
        [`o${i}`, fork.owner],
        [`n${i}`, fork.name],
        [`a${i}`, against],
      ]),
    ),
  };
}

/** GitHub's answer to it, in the order asked; null for one it cannot compare, and for no answer at all. */
export function readNews(answer: string, many: number): (News | null)[] | null {
  type Compared = {
    defaultBranchRef: {
      compare: {
        aheadBy: number;
        commits: { nodes: ({ messageHeadline: string; committedDate: string } | null)[] };
      } | null;
    } | null;
  } | null;
  let said: Record<string, Compared> | null | undefined;
  try {
    said = (JSON.parse(answer) as { data?: Record<string, Compared> | null }).data;
  } catch {
    return null;
  }
  if (!said) return null;
  return Array.from({ length: many }, (_, i) => {
    const compared = said[`r${i}`]?.defaultBranchRef?.compare;
    if (!compared) return null;
    const commits = compared.commits.nodes.flatMap((c) =>
      c ? [{ words: c.messageHeadline, when: c.committedDate }] : [],
    );
    return { fresh: compared.aheadBy, commits: commits.reverse() };
  });
}

/** How long an answer holds; how long while checks run or a version is on its way; and how long GitHub is let be after it told nothing. */
const HOLDS_MS = 5 * 60_000;
const SOON_MS = 30_000;
const LET_BE_MS = 60_000;
/** How long GitHub may take. */
const PATIENCE_MS = 20_000;

const moves = ({ checks, live }: AboutGitHub) =>
  checks?.state === "running" || live?.next === "running";

type Told = {
  at: number;
  /** Asked at once, for something was just done there: GitHub may not have begun with it yet, and tells of no check. */
  soon?: boolean;
} & ({ about: AboutGitHub; places: Places; why?: undefined } | { why: GitHubRefusal });

/** The way to GitHub: `findGh` finds its program, `ask` asks it; three at once, the rest in turn. */
export function toGitHub(findGh = ghHere, ask = askGh) {
  const far = inTurn(3);
  /** Asks, and reads the answer; or says why there is none. `partly`: gh says no where a piece is missing, and hands on the rest. */
  return async function hear<T extends object>(
    what: Asked,
    read: (answer: string) => T | null,
    partly = false,
  ): Promise<T | { why: GitHubRefusal }> {
    const gh = await findGh();
    if (!gh) return { why: "no-gh" };
    const answer = await far(() =>
      ask(gh, what, { signal: AbortSignal.timeout(PATIENCE_MS) }),
    ).catch((error): Said => ({ code: 1, out: "", said: String(error) }));
    const heard = answer.code === 0 || partly ? read(answer.out) : null;
    if (heard) return heard;
    const why = answer.code === 0 ? "odd" : whyNotTold(answer);
    if (why === "odd") console.error(answer.said);
    return { why };
  };
}

/** What GitHub told of the home's repositories, kept while MY.UX runs. */
export function keepAbout(findGh = ghHere, ask = askGh, findGit = gitHere) {
  const hear = toGitHub(findGh, ask);
  const told = new Map<string, Told>();
  const asking = new Map<string, Promise<Told>>();

  const holds = (last: Told) =>
    Date.now() - last.at <
    (last.why ? LET_BE_MS : last.soon || moves(last.about) ? SOON_MS : HOLDS_MS);

  const askNow = async (repository: OnGitHub): Promise<Told> => {
    const { owner, name } = repository;
    const heard = await hear({ query: QUESTION, said: { owner, name } }, readAbout);
    if ("why" in heard) return { at: Date.now(), ...heard };
    const { about, places, against } = heard;
    if (about.original && against) {
      // a second question, for only the first one's answer says where the original stands; without
      // its answer the rest still holds
      const news = await hear(
        askNews([{ fork: repository, against }]),
        (answer) => readNews(answer, 1),
        true,
      );
      if (Array.isArray(news) && news[0]) about.original = { ...about.original, ...news[0] };
    }
    return { at: Date.now(), about, places };
  };

  async function tell(
    home: string,
    name: string,
    again: boolean,
  ): Promise<Told & { link: string }> {
    const link = await linkOf(home, name, findGit);
    const repository = link ? onGitHub(link) : null;
    if (!repository) throw new NotFetched("missing");
    const key = repository.link.toLowerCase();
    const last = told.get(key);
    // while it is being asked the last answer is old news, whoever wants to know
    if (last && !again && holds(last) && !asking.has(key))
      return { ...last, link: repository.link };
    // asked by the page and the tile at once, it is one question
    const now = asking.get(key) ?? askNow(repository).finally(() => void asking.delete(key));
    asking.set(key, now);
    const fresh = await now;
    // one question answers all who ask at once: that it was asked for in a hurry holds for all of them
    if (again || told.get(key)?.at !== fresh.at) told.set(key, { ...fresh, soon: again });
    return { ...fresh, link: repository.link };
  }

  return {
    /** Somebody else is signed in: what was told before, and what was refused, holds no longer. */
    forget(): void {
      told.clear();
    },

    /** What GitHub knows of a repository of the home: as it said last while that holds, else, or `again`, asked anew. */
    async about(home: string, name: string, again = false): Promise<AboutGitHub> {
      const now = await tell(home, name, again);
      if (now.why) throw new NotFetched(now.why);
      return now.about;
    },

    /** The address of what is live, of the last release, of the original and what is new in it: null when GitHub named none. */
    async place(home: string, name: string, of: keyof Places): Promise<string | null> {
      const now = await tell(home, name, false);
      if (now.why) return null;
      const at = now.places[of];
      return at?.startsWith("/") ? now.link + at : at;
    },
  };
}
