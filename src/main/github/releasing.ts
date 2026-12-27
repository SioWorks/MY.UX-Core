import {
  type GitHubRefusal,
  type OnGitHub,
  onGitHub,
  type Release,
  type Releases,
  type ToPublish,
} from "../../shared/github";
import { gitHere } from "../programs/git";
import { aroundIt, askProgram, type Said } from "../programs/programs";
import { linkOf, NotFetched } from "./fetching";
import { askGh, ghHere, SAID_TO_GH, toGitHub, whyNotTold } from "./github";
import { keyIn } from "./secrets";

// A VERSION, published on GitHub from the page: a number, and what is new in it. It is made of the
// commit GitHub shows first, as it was shown, and of nothing that waits here. It can be laid ready
// as a draft first, which only those see who run the repository.

const QUESTION = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    viewerPermission
    defaultBranchRef {
      name
      target {
        ... on Commit {
          oid messageHeadline committedDate
          history(first: 100) { totalCount nodes { messageHeadline messageBody committedDate } }
        }
      }
    }
    releases(first: 30, orderBy: { field: CREATED_AT, direction: DESC }) {
      totalCount
      nodes { databaseId tagName name isDraft isPrerelease publishedAt createdAt description }
    }
  }
}`;

/** What came since a version; and which commit a name stands for already. */
const SINCE = `query($owner: String!, $name: String!, $tag: String!, $branch: String!) {
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: $tag) {
      compare(headRef: $branch) {
        aheadBy
        commits(last: 100) { nodes { messageHeadline messageBody committedDate } }
      }
    }
  }
}`;
const STANDS_FOR = `query($owner: String!, $name: String!, $tag: String!) {
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: $tag) {
      target { oid ... on Tag { target { oid } } }
    }
  }
}`;

type InWords = { messageHeadline: string; messageBody: string; committedDate: string } | null;
type Answer = {
  data?: {
    repository?: {
      viewerPermission: string | null;
      defaultBranchRef: {
        name: string;
        target: {
          oid?: string;
          messageHeadline?: string;
          committedDate?: string;
          history?: { totalCount: number; nodes: InWords[] };
        } | null;
      } | null;
      releases: {
        totalCount: number;
        nodes: ({
          databaseId: number;
          tagName: string;
          name: string | null;
          isDraft: boolean;
          isPrerelease: boolean;
          publishedAt: string | null;
          createdAt: string;
          description: string | null;
        } | null)[];
      };
    } | null;
  };
};

/** A commit in its own words: the first line, and the rest. */
type Words = { words: string; more: string; when: string };
const inWords = (nodes: InWords[]): Words[] =>
  nodes.flatMap((c) =>
    c ? [{ words: c.messageHeadline, more: c.messageBody, when: c.committedDate }] : [],
  );

/** The most that is told of a version's own words. */
const LONGEST = 20_000;

type Read = {
  mayPublish: boolean;
  branch: string | null;
  upTo: Releases["upTo"];
  all: Release[];
  more: number;
  /** All commits there are, the last hundred told: where no version is before. */
  history: { count: number; commits: Words[] };
};

/** GitHub's answer, read; null for none. */
export function readReleases(answer: string): Read | null {
  let said: NonNullable<Answer["data"]>["repository"];
  try {
    said = (JSON.parse(answer) as Answer).data?.repository;
  } catch {
    return null;
  }
  if (!said) return null;
  const head = said.defaultBranchRef?.target;
  const all = said.releases.nodes.flatMap((r): Release[] =>
    r
      ? [
          {
            id: r.databaseId,
            tag: r.tagName,
            name: r.name || r.tagName,
            when: r.publishedAt ?? r.createdAt,
            draft: r.isDraft,
            early: r.isPrerelease,
            words: (r.description ?? "").replaceAll("\r\n", "\n").slice(0, LONGEST),
          },
        ]
      : [],
  );
  return {
    mayPublish: /^(?:ADMIN|MAINTAIN|WRITE)$/.test(said.viewerPermission ?? ""),
    branch: said.defaultBranchRef?.name ?? null,
    upTo: head?.oid
      ? { id: head.oid, words: head.messageHeadline ?? "", when: head.committedDate ?? "" }
      : null,
    all,
    more: said.releases.totalCount - all.length,
    history: {
      count: head?.history?.totalCount ?? 0,
      commits: inWords(head?.history?.nodes ?? []),
    },
  };
}

function readSince(answer: string): { count: number; commits: Words[] } | null {
  type Since = {
    data?: {
      repository?: {
        ref: { compare: { aheadBy: number; commits: { nodes: InWords[] } } | null } | null;
      } | null;
    };
  };
  try {
    const compared = (JSON.parse(answer) as Since).data?.repository?.ref?.compare;
    if (!compared) return null;
    return { count: compared.aheadBy, commits: inWords(compared.commits.nodes).reverse() };
  } catch {
    return null;
  }
}

/** The commit a tag stands for, or none where there is no such tag; null for no answer. */
function readStandsFor(answer: string): { id: string | null } | null {
  type Tag = {
    data?: {
      repository?: { ref: { target: { oid: string; target?: { oid: string } } } | null } | null;
    };
  };
  try {
    const it = (JSON.parse(answer) as Tag).data?.repository;
    return it ? { id: it.ref?.target.target?.oid ?? it.ref?.target.oid ?? null } : null;
  } catch {
    return null;
  }
}

/** The number after this one: its middle one more, as a version with something new in it has; empty where it is no number. */
export function nextAfter(tag: string | null): string {
  if (tag === null) return "0.1.0";
  const parts = /^([a-z]*[-_ ]?)(\d+)(?:\.(\d+))?(?:\.(\d+))?$/i.exec(tag);
  if (!parts) return "";
  const [, before = "", first = "0", second, third] = parts;
  if (second === undefined) return `${before}${Number(first) + 1}`;
  return `${before}${first}.${Number(second) + 1}${third === undefined ? "" : ".0"}`;
}

/** A name git takes for a tag, and nobody reads wrongly. */
const isVersion = (said: string) =>
  /^[\w][\w.+-]{0,99}$/.test(said) && !/\.\.|\.$|\.lock$/.test(said);

/** Why GitHub did not publish it, from its own words. */
export function whyNotPublished(said: Pick<Said, "code" | "said">): GitHubRefusal {
  const why = whyNotTold(said);
  if (why !== "odd") return why;
  if (/already_exists|already exists/i.test(said.said)) return "version-taken";
  if (/immutable|rule|protected/i.test(said.said)) return "rules";
  if (/tag_name|target_commitish|HTTP 422/i.test(said.said)) return "bad-version";
  if (/HTTP 40[34]|not accessible|admin rights/i.test(said.said)) return "no-right";
  return why;
}

const PATIENCE_MS = 40_000;
/** What an AI is sent at most of the commits, and of the versions before. */
const MOST_SENT = 24_000;
const MOST_EARLIER = 3_000;
/** Lines a program adds under a commit's words: of no help here. */
const TRAILER = /^(?:co-authored-by|signed-off-by|reviewed-by):.*$/gim;

export function keepReleasing(
  findGh = ghHere,
  ask = askGh,
  program = askProgram,
  findGit = gitHere,
) {
  const hear = toGitHub(findGh, ask);
  /** What was told last of each repository: a version is made of that, and an AI is told of that. */
  const told = new Map<string, { now: Releases; commits: Words[]; pages: Map<number, string> }>();

  async function repositoryOf(home: string, name: string): Promise<OnGitHub> {
    const repository = onGitHub((await linkOf(home, name, findGit)) ?? "");
    if (!repository) throw new NotFetched("missing");
    return repository;
  }

  return {
    /** The versions of a repository, and what a next one would be. */
    async releases(home: string, name: string): Promise<Releases> {
      const repository = await repositoryOf(home, name);
      const whose = { owner: repository.owner, name: repository.name };
      const heard = await hear({ query: QUESTION, said: whose }, readReleases, true);
      if ("why" in heard) throw new NotFetched(heard.why);
      const last = heard.all.find((r) => !r.draft)?.tag ?? null;
      const since =
        last !== null && heard.branch
          ? await hear(
              {
                query: SINCE,
                said: { ...whose, tag: `refs/tags/${last}`, branch: heard.branch },
              },
              readSince,
              true,
            )
          : heard.history;
      // where GitHub cannot say what came since, a version can be published all the same
      const { count, commits } = "why" in since ? { count: null, commits: [] } : since;
      const now: Releases = {
        all: heard.all,
        more: heard.more,
        upTo: heard.upTo,
        after: last,
        count,
        commits: commits.map(({ words, when }) => ({ words, when })),
        next: nextAfter(last),
        mayPublish: heard.mayPublish,
      };
      told.set(repository.link, {
        now,
        commits,
        pages: new Map(
          heard.all.map((r) => [
            r.id,
            r.draft
              ? `${repository.link}/releases`
              : `${repository.link}/releases/tag/${encodeURIComponent(r.tag)}`,
          ]),
        ),
      });
      return now;
    },

    /** Publishes one, or lays it ready as a draft; a draft laid ready before is written anew, or published. */
    async publish(home: string, name: string, wanted: ToPublish): Promise<void> {
      const repository = await repositoryOf(home, name);
      const last = told.get(repository.link)?.now;
      const upTo = last?.upTo;
      const draft = wanted.id === null ? null : last?.all.find((r) => r.id === wanted.id);
      // what is out already is not written over
      if (!last?.mayPublish || !upTo || draft === undefined || draft?.draft === false)
        throw new NotFetched("missing");
      const tag = wanted.tag.trim();
      if (!isVersion(tag)) throw new NotFetched("bad-version");
      if (wanted.words.split("\n").some((line) => keyIn(line))) throw new NotFetched("key-inside");
      const { owner, name: its } = repository;
      // a tag that is there already would make the version of its commit, and not of the one shown
      const stands = await hear(
        { query: STANDS_FOR, said: { owner, name: its, tag: `refs/tags/${tag}` } },
        readStandsFor,
      );
      if ("why" in stands) throw new NotFetched(stands.why);
      if (stands.id !== null && stands.id !== upTo.id) throw new NotFetched("version-taken");
      const gh = await findGh();
      if (!gh) throw new NotFetched("no-gh");
      const said = await program(
        gh,
        [
          ...["api", "--method", draft ? "PATCH" : "POST", "--hostname", "github.com"],
          `repos/${owner}/${its}/releases${draft ? `/${draft.id}` : ""}`,
          // handed over beside the address: words of any length, and none of them in a list of what runs
          ...["--input", "-"],
        ],
        {
          input: JSON.stringify({
            tag_name: tag,
            target_commitish: upTo.id,
            name: draft && draft.name !== draft.tag ? draft.name : tag,
            body: wanted.words.trim(),
            draft: wanted.draft,
          }),
          signal: AbortSignal.timeout(PATIENCE_MS),
          env: aroundIt(SAID_TO_GH),
        },
      );
      if (said.code === 0) return;
      const why = whyNotPublished({ ...said, said: `${said.said}\n${said.out}` });
      if (why === "odd") console.error(said.said);
      throw new NotFetched(why);
    },

    /** The page of one, or of all where it is a draft; null for one that was not told. */
    async page(home: string, name: string, id: number): Promise<string | null> {
      const { link } = await repositoryOf(home, name);
      return told.get(link)?.pages.get(id) ?? null;
    },

    /** What is new since the last version, in words for an AI; null where something in it looks like a key. */
    async inWords(home: string, name: string): Promise<string | null> {
      const { link } = await repositoryOf(home, name);
      const last = told.get(link);
      if (!last?.commits.length) throw new NotFetched("nothing");
      const earlier = last.now.all
        .filter((r) => !r.draft && r.words)
        .slice(0, 2)
        .map((r) => r.words.slice(0, MOST_EARLIER / 2))
        .join("\n\n---\n\n");
      const commits = last.commits
        .map(({ words, more }) => `- ${words}\n${more.replaceAll(TRAILER, "").trim()}`.trim())
        .join("\n")
        .slice(0, MOST_SENT);
      if (`${earlier}\n${commits}`.split("\n").some((line) => keyIn(line))) return null;
      return `<earlier>\n${earlier}\n</earlier>\n<commits>\n${commits}\n</commits>`;
    },
  };
}
