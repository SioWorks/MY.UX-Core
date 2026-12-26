// WHAT GITHUB WOULD SAY of a made-up repository, in the shape its own program hands on; every piece
// can be told anew.

type Check = {
  name: string;
  status?: string;
  conclusion?: string | null;
  context?: string;
  state?: string;
};
type Deployment = {
  environment: string;
  commitOid: string;
  state: string;
  url?: string;
  at?: string;
};

export const HEAD = "a".repeat(40);
export const OLDER = "b".repeat(40);

export function answerOf({
  words = null,
  home = null,
  isPrivate = false,
  parent = null,
  checks = null,
  overall = "SUCCESS",
  deployments = [],
  releases = [],
  isMine = true,
  requests = 0,
  changed = "2026-12-22T09:11:00Z",
}: {
  words?: string | null;
  home?: string | null;
  isPrivate?: boolean;
  parent?: string | null;
  checks?: Partial<Check>[] | null;
  overall?: string;
  deployments?: Deployment[];
  releases?: { name?: string; tag: string; at?: string | null; draft?: boolean }[];
  isMine?: boolean;
  requests?: number;
  changed?: string | null;
} = {}): string {
  return JSON.stringify({
    data: {
      repository: {
        description: words,
        homepageUrl: home,
        isPrivate,
        viewerCanAdminister: isMine,
        pushedAt: changed,
        parent: parent && { nameWithOwner: parent, defaultBranchRef: { name: "main" } },
        defaultBranchRef: {
          name: "main",
          target: {
            oid: HEAD,
            statusCheckRollup: checks && { state: overall, contexts: { nodes: checks } },
          },
        },
        pullRequests: { totalCount: requests },
        releases: {
          nodes: releases.map((r) => ({
            name: r.name ?? null,
            tagName: r.tag,
            publishedAt: r.at === undefined ? "2026-12-20T10:00:00Z" : r.at,
            isDraft: r.draft ?? false,
            url: `https://github.com/garden/beans/releases/tag/${r.tag}`,
          })),
        },
        deployments: {
          nodes: deployments.map((d) => ({
            environment: d.environment,
            commitOid: d.commitOid,
            latestStatus: {
              state: d.state,
              environmentUrl: d.url ?? null,
              createdAt: d.at ?? "2026-12-23T12:22:00Z",
            },
          })),
        },
      },
    },
  });
}

/** What GitHub would say of the person's own repositories, or of those with their star: a page of them. */
export function listOf(
  repositories: {
    name: string;
    owner?: string;
    words?: string;
    isPrivate?: boolean;
    atRest?: boolean;
    from?: string | null;
    changed?: string | null;
    version?: string;
  }[],
  next: string | null = null,
): string {
  return JSON.stringify({
    data: {
      viewer: {
        login: "garden",
        list: {
          pageInfo: { hasNextPage: next !== null, endCursor: next },
          nodes: repositories.map((p) => ({
            name: p.name,
            owner: { login: p.owner ?? "garden" },
            description: p.words ?? null,
            isPrivate: p.isPrivate ?? false,
            isArchived: p.atRest ?? false,
            isFork: p.from !== undefined,
            pushedAt: p.changed === undefined ? "2026-12-22T09:11:00Z" : p.changed,
            parent: p.from ? { nameWithOwner: p.from, defaultBranchRef: { name: "main" } } : null,
            latestRelease: p.version ? { name: "", tagName: p.version } : null,
          })),
        },
      },
    },
  });
}

/** What GitHub would say of forks held against their originals: how many commits are new there; null for one it cannot compare. */
export function newsOf(...fresh: (number | null)[]): string {
  const compared = (n: number) => ({
    aheadBy: n,
    commits: {
      // the last three, the oldest of them first
      nodes: Array.from({ length: Math.min(n, 3) }, (_, i) => ({
        messageHeadline: `Seed ${n - Math.min(n, 3) + i + 1}`,
        committedDate: "2026-12-23T08:00:00Z",
      })),
    },
  });
  return JSON.stringify({
    data: Object.fromEntries(
      fresh.map((n, i) => [
        `r${i}`,
        { defaultBranchRef: { compare: n === null ? n : compared(n) } },
      ]),
    ),
  });
}

/** A check as GitHub tells of it by itself: one it runs, with a number and steps; or, with an address of its own, one another service tells of. */
type CheckInFull = {
  id?: number;
  name: string;
  how: string;
  from?: string | null;
  to?: string | null;
  steps?: [name: string, how: string, from?: string, to?: string][];
  found?: { at?: string; line?: number; words: string; level?: string }[];
  words?: string;
  page?: string;
};

/** What GitHub would say of the checks of the version it shows first. */
export function checksOf(checks: CheckInFull[] | null, words = "Beans in rows"): string {
  const ends = (how: string) =>
    how === "IN_PROGRESS" || how === "PENDING"
      ? { status: how, conclusion: null }
      : { status: "COMPLETED", conclusion: how };
  const at = "2026-12-24T10:00:00Z";
  return JSON.stringify({
    data: {
      repository: {
        defaultBranchRef: {
          target: {
            oid: HEAD,
            messageHeadline: words,
            committedDate: "2026-12-24T09:59:00Z",
            statusCheckRollup: checks && {
              contexts: {
                nodes: checks.map((c) =>
                  c.id === undefined
                    ? {
                        context: c.name,
                        state: c.how,
                        description: c.words ?? null,
                        targetUrl: c.page ?? null,
                        createdAt: at,
                      }
                    : {
                        databaseId: c.id,
                        name: c.name,
                        ...ends(c.how),
                        startedAt: c.from ?? at,
                        completedAt: c.how === "IN_PROGRESS" ? null : (c.to ?? at),
                        permalink:
                          c.page ?? `https://github.com/garden/beans/actions/runs/1/job/${c.id}`,
                        title: c.words ?? null,
                        checkSuite: { workflowRun: { workflow: { name: "check" } } },
                        annotations: {
                          nodes: (c.found ?? []).map((f) => ({
                            annotationLevel: f.level ?? "FAILURE",
                            message: f.words,
                            path: f.at ?? ".github",
                            location: { start: { line: f.line ?? 1 } },
                          })),
                        },
                        steps: {
                          nodes: (c.steps ?? []).map(([name, how, from = at, to = at]) => ({
                            name,
                            ...ends(how),
                            startedAt: from,
                            completedAt: ends(how).conclusion && to,
                          })),
                        },
                      },
                ),
              },
            },
          },
        },
      },
    },
  });
}

/** What a check's step would write, as gh hands it on: the check, the step, and a time before every line. */
export const wroteOf = (step: string, lines: string[], name = "test"): string =>
  lines
    .map(
      (line, i) => `${name}\t${step}\t${i ? "" : "\uFEFF"}2026-12-24T10:00:01.1234567Z ${line}\n`,
    )
    .join("");

/** What GitHub would say of what is proposed for a repository. */
export function proposalsOf(
  proposals: {
    number: number;
    title: string;
    words?: string;
    who?: string | null;
    isMine?: boolean;
    into?: string;
    upTo?: string;
    draft?: boolean;
    fits?: "MERGEABLE" | "CONFLICTING" | "UNKNOWN";
    state?: string;
    checks?: Partial<Check>[];
    overall?: string;
    files?: [path: string, come: number, go: number, how?: string][];
    count?: number;
  }[],
  { may = "ADMIN", ways = ["merge", "squash"], more = 0 } = {},
): string {
  return JSON.stringify({
    data: {
      repository: {
        viewerPermission: may,
        mergeCommitAllowed: ways.includes("merge"),
        squashMergeAllowed: ways.includes("squash"),
        defaultBranchRef: { name: "main" },
        pullRequests: {
          totalCount: proposals.length + more,
          nodes: proposals.map((p) => {
            const files = p.files ?? [];
            const sum = (of: 1 | 2) => files.reduce((n, f) => n + f[of], 0);
            return {
              number: p.number,
              title: p.title,
              body: p.words ?? "",
              createdAt: "2026-12-25T09:00:00Z",
              isDraft: p.draft ?? false,
              viewerDidAuthor: p.isMine ?? false,
              viewerCanClose: p.isMine ?? false,
              author: p.who === null ? null : { login: p.who ?? "claude" },
              baseRefName: p.into ?? "main",
              headRefOid: p.upTo ?? "c".repeat(40),
              mergeable: p.fits ?? "MERGEABLE",
              mergeStateStatus: p.state ?? "CLEAN",
              additions: sum(1),
              deletions: sum(2),
              changedFiles: p.count ?? files.length,
              files: {
                nodes: files.map(([path, additions, deletions, changeType = "MODIFIED"]) => ({
                  path,
                  additions,
                  deletions,
                  changeType,
                })),
              },
              commits: {
                totalCount: 2,
                nodes: [
                  {
                    commit: {
                      statusCheckRollup: p.checks
                        ? { state: p.overall ?? "SUCCESS", contexts: { nodes: p.checks } }
                        : null,
                    },
                  },
                ],
              },
            };
          }),
        },
      },
    },
  });
}

type InWords = [words: string, more?: string];
const commitsOf = (commits: InWords[]) =>
  commits.map(([messageHeadline, messageBody = ""]) => ({
    messageHeadline,
    messageBody,
    committedDate: "2026-12-25T08:00:00Z",
  }));

/** What GitHub would say of a repository's versions, the newest first. */
export function releasesOf(
  releases: {
    id: number;
    tag: string;
    name?: string;
    draft?: boolean;
    early?: boolean;
    words?: string;
  }[],
  {
    may = "ADMIN",
    head = HEAD as string | null,
    history = [["The first"]] as InWords[],
    more = 0,
  } = {},
): string {
  return JSON.stringify({
    data: {
      repository: {
        viewerPermission: may,
        defaultBranchRef: head && {
          name: "main",
          target: {
            oid: head,
            messageHeadline: history[0]?.[0] ?? "",
            committedDate: "2026-12-25T08:00:00Z",
            history: { totalCount: history.length, nodes: commitsOf(history) },
          },
        },
        releases: {
          totalCount: releases.length + more,
          nodes: releases.map((r) => ({
            databaseId: r.id,
            tagName: r.tag,
            name: r.name ?? null,
            isDraft: r.draft ?? false,
            isPrerelease: r.early ?? false,
            publishedAt: r.draft ? null : "2026-12-20T10:00:00Z",
            createdAt: "2026-12-19T10:00:00Z",
            description: r.words ?? null,
          })),
        },
      },
    },
  });
}

/** What GitHub would say came since a version, the oldest first as it does. */
export const sinceOf = (commits: InWords[], aheadBy = commits.length): string =>
  JSON.stringify({
    data: { repository: { ref: { compare: { aheadBy, commits: { nodes: commitsOf(commits) } } } } },
  });

/** What GitHub would say of a year: so much on each day, its last day given; the rest nothing. */
export function yearOf(last: string, counts: number[]): string {
  const day = (back: number) =>
    new Date(Date.parse(`${last}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
  // whole weeks, from a Sunday on, as GitHub hands them out
  const lastOf = new Date(`${last}T00:00:00Z`).getUTCDay();
  const many = 52 * 7 + lastOf + 1;
  const days = Array.from({ length: many }, (_, i) => i);
  const all = days.map((i) => {
    const count = counts[many - 1 - i] ?? 0;
    const most = Math.max(1, ...counts);
    const level = count === 0 ? 0 : Math.min(4, Math.ceil((count / most) * 4));
    return {
      date: day(many - 1 - i),
      contributionCount: count,
      contributionLevel: [
        "NONE",
        "FIRST_QUARTILE",
        "SECOND_QUARTILE",
        "THIRD_QUARTILE",
        "FOURTH_QUARTILE",
      ][level],
    };
  });
  return JSON.stringify({
    data: {
      viewer: {
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: counts.reduce((n, c) => n + c, 0),
            weeks: Array.from({ length: Math.ceil(many / 7) }, (_, w) => ({
              contributionDays: all.slice(w * 7, w * 7 + 7),
            })),
          },
        },
      },
    },
  });
}
