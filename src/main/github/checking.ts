import {
  type Check,
  type CheckLine,
  type CheckState,
  type Checks,
  type GitHubRefusal,
  onGitHub,
  type WhyFailed,
} from "../../shared/github";
import { gitHere } from "../programs/git";
import { aroundIt, askProgram, type Said } from "../programs/programs";
import { linkOf, NotFetched } from "./fetching";
import { address, askGh, ghHere, SAID_TO_GH, stateOf, toGitHub, whyNotTold } from "./github";
import { keyIn } from "./secrets";

// WHY A CHECK FAILED: the checks of the version GitHub shows first, one by one, with their steps;
// of one that failed the lines that say why, out of the hundreds it wrote; and one run again. Read
// through gh. Running one again is the only thing here that changes anything on GitHub, and it is
// done when the person presses for it.

const QUESTION = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          oid
          messageHeadline
          committedDate
          statusCheckRollup {
            contexts(first: 50) {
              nodes {
                ... on CheckRun {
                  databaseId name status conclusion startedAt completedAt permalink title
                  checkSuite { workflowRun { workflow { name } } }
                  annotations(first: 10) {
                    nodes { annotationLevel message path location { start { line } } }
                  }
                  steps(first: 60) { nodes { name status conclusion startedAt completedAt } }
                }
                ... on StatusContext { context state description targetUrl createdAt }
              }
            }
          }
        }
      }
    }
  }
}`;

type Timed = { startedAt?: string | null; completedAt?: string | null };
type Context = Timed & {
  databaseId?: number | null;
  name?: string;
  status?: string;
  conclusion?: string | null;
  permalink?: string | null;
  title?: string | null;
  checkSuite?: { workflowRun?: { workflow?: { name: string } | null } | null } | null;
  annotations?: {
    nodes: ({
      annotationLevel: string | null;
      message: string;
      path: string;
      location: { start: { line: number } } | null;
    } | null)[];
  } | null;
  steps?: {
    nodes: ((Timed & { name: string; status: string; conclusion: string | null }) | null)[];
  } | null;
  context?: string;
  state?: string;
  description?: string | null;
  targetUrl?: string | null;
  createdAt?: string;
};
type Answer = {
  data?: {
    repository?: {
      defaultBranchRef: {
        target: {
          oid?: string;
          messageHeadline?: string;
          committedDate?: string;
          statusCheckRollup?: { contexts: { nodes: (Context | null)[] } } | null;
        } | null;
      } | null;
    } | null;
  };
};

/** How many seconds something took; null while it goes on. */
const took = ({ startedAt, completedAt }: Timed): number | null =>
  startedAt && completedAt
    ? Math.max(0, Math.round((Date.parse(completedAt) - Date.parse(startedAt)) / 1000))
    : null;

/** Said of every step that ends badly, and of no help. */
const NO_HELP = /^Process completed with exit code \d+\.?$/;

/** What a check says of itself: what it found wrong and where; or its one sentence. */
function wordsOf(c: Context): string[] {
  const found = (c.annotations?.nodes ?? []).flatMap((a) => {
    if (a?.annotationLevel !== "FAILURE" || NO_HELP.test(a.message.trim())) return [];
    const words = a.message.trim().split("\n").slice(0, 3).join(" ");
    // GitHub's own notes name a folder that is none of the repository's files
    const line = a.location?.start.line;
    return [
      a.path && a.path !== ".github" ? `${a.path}${line ? `:${line}` : ""}: ${words}` : words,
    ];
  });
  const itself = (c.title ?? c.description ?? "").trim();
  return found.length ? [...new Set(found)].slice(0, 5) : itself ? [itself] : [];
}

const FIRST: CheckState[] = ["failed", "running", "passed", "left-out"];

/** GitHub's answer, read: the checks, the failed ones first; and the page of each, by what it is asked for by. Null for no answer. */
export function readChecks(
  answer: string,
): { checks: Checks; pages: Map<string, string | null> } | null {
  let said: NonNullable<Answer["data"]>["repository"];
  try {
    said = (JSON.parse(answer) as Answer).data?.repository;
  } catch {
    return null;
  }
  const head = said?.defaultBranchRef?.target;
  if (!head?.oid) return null;
  const pages = new Map<string, string | null>();
  const all = (head.statusCheckRollup?.contexts.nodes ?? []).flatMap((c): Check[] => {
    if (!c) return [];
    const of = c.checkSuite?.workflowRun?.workflow?.name ?? null;
    const name = c.name ?? c.context ?? "";
    // GitHub numbers a check that runs; one another service tells of has its name alone
    const id = c.databaseId ? String(c.databaseId) : `by name: ${name}`;
    pages.set(id, address(c.permalink ?? c.targetUrl)?.href ?? null);
    return [
      {
        id,
        name,
        state: stateOf(c.status && c.status !== "COMPLETED" ? null : (c.conclusion ?? c.state)),
        of: c.databaseId ? of : null,
        when: c.completedAt ?? c.startedAt ?? c.createdAt ?? null,
        took: took(c),
        steps: (c.steps?.nodes ?? []).flatMap((s) =>
          s
            ? [
                {
                  name: s.name,
                  state:
                    s.status === "COMPLETED"
                      ? stateOf(s.conclusion)
                      : s.status === "IN_PROGRESS"
                        ? "running"
                        : "waits",
                  took: took(s),
                },
              ]
            : [],
        ),
        words: wordsOf(c),
      },
    ];
  });
  return {
    checks: {
      commit: {
        id: head.oid,
        words: head.messageHeadline ?? "",
        when: head.committedDate ?? "",
      },
      all: all.sort((a, b) => FIRST.indexOf(a.state) - FIRST.indexOf(b.state)),
    },
    pages,
  };
}

/** The time GitHub sets before every line, and the mark a file may begin with. */
const STAMP = /^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/;
/** Colours meant for a terminal: as they are, and as gh spells them out. */
const COLOURS = new RegExp(`(?:${String.fromCharCode(27)}|\\^\\[)\\[[0-9;?]*[A-Za-z]`, "g");
/** GitHub's own marks at a line's beginning. */
const MARK = /^##\[(\w+)\]/;

/** What a line has that tells of something gone wrong, in the words of the usual tools. */
const TELLS = [
  /^\s*(?:✘|✖|×|✗|❌|⨯)/,
  // the same on Windows, in letters
  /^\s*x\s+\d+\s/,
  /\b[\w.]*(?:Error|Exception)(?: \[\w+\])?:/,
  /\berror(?:\[\w+\]| [A-Z]+\d+)?:/i,
  /^\s*\d+:\d+\s+error\b/,
  /\bnpm (?:ERR!|error)/,
  /\bFAIL(?:ED|URES?)?\b/,
  /\b(?:fatal|panicked at|Traceback \(most recent call last\))/,
  /^E\s{2,}\S/,
  /\b[1-9]\d* (?:failed|failing|failures?|errors?)\b/i,
];
/** A line of something that went well may name an error too. */
const WELL = /^\s*(?:✓|✔|√|ok\b|PASS\b)/;
const tellsOf = (text: string) => !WELL.test(text) && TELLS.some((shape) => shape.test(text));

/** The longest line that is told whole. */
const LONGEST = 600;
/** Where the lines are more than anybody reads: so many from where it begins to go wrong, so many from the end. */
const BEGINNING = 160;
const END = 140;
/** So many of the last, where no line tells of anything. */
const LAST = 60;

type Told = { text: string; tells: boolean };

/** The name gh gives where it cannot say to which step the lines belong: then they are the whole check's. */
const WHOLE = "UNKNOWN STEP";

/**
 * What a failed check wrote, as gh hands it on — the check, the step and the line, with a tab
 * between: without times, colours and marks, from the first line that tells of something wrong. A
 * line that holds what looks like a key is left out, for these lines are made to be handed on.
 */
export function readLines(out: string): WhyFailed {
  let raw = out
    .replace(/\n$/, "")
    .split("\n")
    .flatMap((line) => {
      const [, step, ...rest] = line.replace(/\r$/, "").split("\t");
      const text = rest.join("\t").replace(STAMP, "").replaceAll(COLOURS, "");
      return step === undefined ? [] : [{ step, text: text.slice(text.lastIndexOf("\r") + 1) }];
    });
  if (raw[0]?.step === WHOLE) {
    const wrong = raw.findIndex((l) => l.text.startsWith("##[error]"));
    const from = raw.slice(0, wrong + 1).findLastIndex((l) => l.text.startsWith("##[group]Run "));
    if (from >= 0) raw = raw.slice(from, wrong + 1);
  }

  let ran: string | null = null;
  let heading = false;
  const lines: Told[] = [];
  for (const { text } of raw) {
    const mark = MARK.exec(text)?.[1];
    const said = text.replace(MARK, "").trimEnd();
    // a step begins with what it runs, and all that was set for it
    if (mark === "group" && said.startsWith("Run ")) {
      ran ??= said.slice(4);
      heading = true;
    }
    if (mark === "endgroup") heading = false;
    else if (!heading && mark !== "debug") {
      // one empty line is as good as five
      if (!said && !lines.at(-1)?.text) continue;
      const key = keyIn(said);
      lines.push(
        key
          ? { text: `(a line left out: it holds what looks like ${key.what})`, tells: false }
          : {
              text: said.length > LONGEST ? `${said.slice(0, LONGEST)}…` : said,
              tells: mark === "error" ? !NO_HELP.test(said) : tellsOf(said),
            },
      );
    }
  }
  while (lines.length && !lines.at(-1)?.text) lines.pop();

  const wrong = lines.findIndex((l) => l.tells);
  const from = Math.max(0, wrong < 0 ? lines.length - LAST : wrong - 2);
  const kept: CheckLine[] = lines.slice(from);
  const over = kept.length - BEGINNING - END;
  if (over > 0) kept.splice(BEGINNING, over, { out: over });
  if (from) kept.unshift({ out: from });
  const [first] = raw;
  return { step: first && first.step !== WHOLE ? first.step : null, ran, lines: kept };
}

/** Why the lines were not told, from gh's words. */
export function whyNotRead(said: Pick<Said, "code" | "said">): GitHubRefusal {
  if (/still in progress/i.test(said.said)) return "still-runs";
  if (/log not found|HTTP 404|HTTP 410/i.test(said.said)) return "no-lines";
  return whyNotTold(said);
}

/** Why GitHub does not run a check again, from its own words. */
export function whyNotAgain(said: Pick<Said, "code" | "said">): GitHubRefusal {
  const why = whyNotTold(said);
  if (why !== "odd") return why;
  if (/already running/i.test(said.said)) return "still-runs";
  if (/month ago|cannot be re-?(?:run|tried)|workflow file/i.test(said.said)) return "not-again";
  if (/HTTP 40[34]|admin rights|not accessible/i.test(said.said)) return "no-right";
  return why;
}

/** How long GitHub may take: the lines of all its checks come in one parcel. */
const PATIENCE_MS = 60_000;
/** The most of them that is held: what went wrong stands near the end. */
const HELD = 4 * 1024 * 1024;

export function keepChecking(
  findGh = ghHere,
  ask = askGh,
  program = askProgram,
  findGit = gitHere,
) {
  const hear = toGitHub(findGh, ask);
  /** What was told last of each repository: only of that anything more is asked, or opened. */
  const told = new Map<string, { checks: Checks; pages: Map<string, string | null> }>();

  async function repositoryOf(home: string, name: string) {
    const repository = onGitHub((await linkOf(home, name, findGit)) ?? "");
    if (!repository) throw new NotFetched("missing");
    return repository;
  }

  /** A check GitHub runs itself, of those told last; and gh, to ask about it. */
  async function known(home: string, name: string, id: string) {
    const repository = await repositoryOf(home, name);
    const check = told.get(repository.link)?.checks.all.find((c) => c.id === id);
    if (!check?.of || !/^\d+$/.test(id)) throw new NotFetched("missing");
    const gh = await findGh();
    if (!gh) throw new NotFetched("no-gh");
    return { gh, at: `${repository.owner}/${repository.name}` };
  }

  const about = () => ({ signal: AbortSignal.timeout(PATIENCE_MS), env: aroundIt(SAID_TO_GH) });

  return {
    /** The checks of the version GitHub shows first, asked now. */
    async checks(home: string, name: string): Promise<Checks> {
      const repository = await repositoryOf(home, name);
      const { owner } = repository;
      const heard = await hear(
        { query: QUESTION, said: { owner, name: repository.name } },
        readChecks,
        true,
      );
      if ("why" in heard) throw new NotFetched(heard.why);
      told.set(repository.link, heard);
      return heard.checks;
    },

    /** The lines that say why one failed. */
    async why(home: string, name: string, id: string): Promise<WhyFailed> {
      const { gh, at } = await known(home, name, id);
      let out = "";
      const said = await program(
        gh,
        ["run", "view", "--job", id, "--log-failed", "--repo", `github.com/${at}`],
        {
          ...about(),
          take: (words) => {
            out = (out + words).slice(-HELD);
          },
        },
      );
      if (said.code !== 0) {
        const why = whyNotRead(said);
        if (why === "odd") console.error(said.said);
        throw new NotFetched(why);
      }
      const why = readLines(out);
      if (!why.lines.length) throw new NotFetched("no-lines");
      return why;
    },

    /** Has GitHub run one again. */
    async again(home: string, name: string, id: string): Promise<void> {
      const { gh, at } = await known(home, name, id);
      const said = await program(
        gh,
        [
          ...["api", "--method", "POST", "--hostname", "github.com"],
          `repos/${at}/actions/jobs/${id}/rerun`,
        ],
        about(),
      );
      if (said.code === 0) return;
      const why = whyNotAgain(said);
      if (why === "odd") console.error(said.said);
      throw new NotFetched(why);
    },

    /** The page of one, as GitHub named it; null when it named none. */
    async page(home: string, name: string, id: string): Promise<string | null> {
      const { link } = await repositoryOf(home, name);
      return told.get(link)?.pages.get(id) ?? null;
    },
  };
}
