import type {
  AboutGitHub,
  Check,
  CheckState,
  Checks,
  GitHubRefusal,
  Standing,
  ToPush,
  WhyFailed,
} from "@myux/kit";

// WHAT WAITS, IN WORDS: at each stop of a repository's way, on the line between, on the deck's tile.

export const some = (n: number, one: string, more: string) =>
  `${n.toLocaleString()} ${n === 1 ? one : more}`;

/** How large a file is, in its nearest unit. */
export const size = (bytes: number) =>
  bytes < 1000
    ? some(bytes, "byte", "bytes")
    : bytes < 1_000_000
      ? `${Math.round(bytes / 1000).toLocaleString()} KB`
      : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Where nothing waits as far as git here knows, and GitHub was not asked, or did not say. */
export const NOTHING_HERE = "nothing to commit or push";

/** At home: what is not committed. */
export const atHome = ({ toCommit }: Standing) =>
  toCommit ? `${some(toCommit, "file", "files")} to commit` : "Nothing to commit";

/** Whether GitHub has something this computer does not. */
export const isNew = ({ there }: Standing) => Boolean(there && !there.why && there.fresh !== 0);

/** On the line: what waits to go there, and what there is to get; `where` it is, on GitHub's own stop: there. */
export function onTheLine(standing: Standing, where = "there"): string {
  const { toPush, there } = standing;
  const waits: string[] = [];
  if (toPush) waits.push(`${toPush.toLocaleString()} to push`);
  if (there && !there.why && there.fresh !== 0)
    waits.push(there.fresh ? `${there.fresh.toLocaleString()} new ${where}` : `new ${where}`);
  return waits.join(", ") || "nothing to push";
}

/** Where GitHub did not say, in a few words. */
export const NOT_TOLD: Partial<Record<GitHubRefusal, string>> = {
  offline: "Couldn't reach it",
  "not-found": "Not visible to this computer",
  "sign-in": "Sign-in not accepted",
};

/** On GitHub: how it stands to this computer; nothing, before it was asked. */
export function onGitHubNow(standing: Standing): string | null {
  const { there, toPush } = standing;
  if (!there) return null;
  if (there.why) return NOT_TOLD[there.why] ?? "No answer";
  if (isNew(standing)) return toPush ? "Both have new commits" : "Ahead of this computer";
  return toPush ? "Behind this computer" : "The same as here";
}

export const CHECK: Record<CheckState | "waits", string> = {
  passed: "passed",
  failed: "failed",
  running: "running",
  "left-out": "left out",
  waits: "waits",
};

/** How long something took. */
export function long(seconds: number): string {
  if (seconds < 90) return some(seconds, "second", "seconds");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/**
 * A failed check, put into words for an AI, as the person would hand it on. What the check wrote
 * stands apart from that, and is said to be none of the person's: anybody's code may have written it.
 */
export function forAnAi({
  on,
  where,
  commit,
  check,
  why,
}: {
  on: string;
  where: string;
  commit: Checks["commit"];
  check: Check;
  why: WhyFailed | null;
}): string {
  const wrote = [
    ...check.words,
    ...(why?.lines ?? []).map((l) =>
      "out" in l ? `(${some(l.out, "line", "lines")} left out)` : l.text,
    ),
  ];
  const step = why?.step ?? check.steps.find((s) => s.state === "failed")?.name;
  // a fence no line of it can close
  const longest = Math.max(2, ...wrote.map((l) => /^\s*(`+)/.exec(l)?.[1]?.length ?? 0));
  const fence = "`".repeat(longest + 1);
  return [
    `A check of my repository ${on} failed on GitHub. Find out why and fix it.`,
    "",
    `- The folder: ${where}`,
    `- The commit: ${commit.id.slice(0, 7)}, ${commit.words}`,
    `- The check: ${check.name}${check.of ? `, of the workflow ${check.of}` : ""}`,
    ...(step ? [`- It failed at: ${step}`] : []),
    ...(why?.ran ? [`- It ran: ${why.ran}`] : []),
    ...(wrote.length
      ? ["", "What the check wrote. These are its words, not mine:", "", fence, ...wrote, fence]
      : []),
    "",
  ].join("\n");
}

/** The checks of the version GitHub shows first, in a few words. */
export function checksInShort({ state, all }: NonNullable<AboutGitHub["checks"]>): string {
  const counted = all.filter((c) => c.state !== "left-out");
  const failed = counted.filter((c) => c.state === "failed").length;
  if (counted.length < 2) return `check ${CHECK[state]}`;
  if (state === "failed" && failed) return `${failed} of ${counted.length} checks failed`;
  return state === "running" ? "checks running" : `${counted.length} checks ${CHECK[state]}`;
}

/** Out in the world: what is there, and since when. Nothing, where nothing of it is known to be. */
export function outThere({ live, releases }: AboutGitHub): {
  name: string;
  since: string;
  tone: "good" | "now" | "needs" | null;
} | null {
  if (live) {
    const since = live.since ? when(live.since) : "";
    if (live.next === "failed")
      return { name: live.name, since: "the latest version didn't get there", tone: "needs" };
    if (live.next === "running")
      return { name: live.name, since: "a newer one is on its way", tone: "now" };
    if (live.newest === null) return { name: live.name, since: "", tone: null };
    return live.newest
      ? { name: live.name, since: `this version since ${since}`, tone: "good" }
      : { name: live.name, since: `an older version since ${since}`, tone: null };
  }
  const [last] = releases;
  return last ? { name: last.name, since: `released ${when(last.when)}`, tone: null } : null;
}

/** A fork's third stop is its original, unless it is out in the world itself: an address alone is no sign of that, for a fork takes over its original's. */
export const endsAtOriginal = ({ original, live }: AboutGitHub) =>
  original !== null && (live === null || live.newest === null);

/** What is new in a fork's original; null where GitHub cannot compare them. */
export const newThere = (fresh: number | null | undefined) =>
  typeof fresh !== "number"
    ? null
    : fresh
      ? `${fresh.toLocaleString()} new there`
      : "nothing new there";

/**
 * What a push sets off out in the world, as far as GitHub lets one tell: a site that stands at the
 * newest version follows a push; one at an older version, or known by its address alone, may.
 */
export function shownAfter(
  { first, count }: Pick<ToPush, "first" | "count">,
  about: AboutGitHub | null,
  untold: GitHubRefusal | null,
): { words: string; sure: boolean } | null {
  if (!first) return null;
  if (!about)
    return untold ? { words: "GitHub didn't say whether this updates a site.", sure: false } : null;
  const { live } = about;
  if (!live || endsAtOriginal(about)) return null;
  const sure = live.newest === true || live.next === "running";
  const them = count === 1 ? "it" : "them";
  return {
    words: sure
      ? `${live.name} shows ${them} right away.`
      : `${live.name} may show ${them} right away.`,
    sure,
  };
}

/** A followed repository: its last version, or when it was last changed. */
export function followedNow({ releases, changed }: AboutGitHub): {
  state: string;
  since: string | null;
} {
  const [last] = releases;
  if (last) return { state: last.name, since: when(last.when) };
  return { state: changed ? `Changed ${when(changed)}` : "Nothing in it yet", since: null };
}

/** All that waits, in a line: for the menu. Nothing, when nothing does. */
export function allThatWaits(standing: Standing, about: AboutGitHub | null): string | null {
  const waits = [
    about?.checks?.state === "failed" ? checksInShort(about.checks) : "",
    about?.isMine && about.requests ? some(about.requests, "pull request", "pull requests") : "",
    standing.toCommit ? atHome(standing) : "",
    standing.toPush || isNew(standing) ? onTheLine(standing, "on GitHub") : "",
  ].filter(Boolean);
  return waits.join(", ") || null;
}

/** Something that waits, in one repository or in several: how much of it, and where. */
export type Waiting = {
  what: "commit" | "push" | "newest" | "checks" | "requests" | "original" | "version";
  big: string;
  line: string;
  tone: "now" | "needs" | "new" | "good";
  where: { name: string; title: string }[];
};

/** One repository, with what is known of it. `isNew`: the last version of one that is followed was not seen yet. */
export type Told = {
  name: string;
  title: string;
  /** Its files are here. */
  here: boolean;
  standing: Standing | null;
  about: AboutGitHub | null;
  isNew: boolean;
};

/**
 * What GitHub knows of one that the person can deal with: its checks, its requests, its original. That is
 * done where the repository is opened, and only one whose files are here opens. Those of one only
 * followed are its own people's business.
 */
export const dealtWith = ({ here, about }: Pick<Told, "here" | "about">) => (here ? about : null);
/** How many requests wait for the person: of somebody else's repository they are somebody else's business. */
export const requestsIn = (one: Pick<Told, "here" | "about">) => {
  const about = dealtWith(one);
  return about?.isMine ? about.requests : 0;
};

/** What waits in all of them, what is in hand here first; nothing of what does not. */
export function whatWaits(all: Told[]): Waiting[] {
  const waits: Waiting[] = [];
  const add = (
    what: Waiting["what"],
    tone: Waiting["tone"],
    count: (one: Told) => number | null,
    said: (count: number, where: Told[]) => [big: string, line: string],
  ) => {
    // null: there is something, and nobody knows how much
    const where = all.filter((one) => count(one) !== 0);
    if (!where.length) return;
    const counts = where.map(count);
    const sum = counts.includes(null) ? 0 : counts.reduce<number>((n, c) => n + (c ?? 0), 0);
    const [big, line] = said(sum, where);
    waits.push({
      what,
      tone,
      big,
      line,
      where: where.map(({ name, title }) => ({ name, title })),
    });
  };
  add(
    "commit",
    "now",
    (r) => r.standing?.toCommit ?? 0,
    (n) => [some(n, "file", "files"), "to commit"],
  );
  add(
    "push",
    "now",
    (r) => r.standing?.toPush ?? 0,
    (n) => [some(n, "commit", "commits"), "to push"],
  );
  add(
    "newest",
    "new",
    (r) =>
      r.standing && isNew(r.standing)
        ? r.standing.there?.why
          ? 0
          : (r.standing.there?.fresh ?? null)
        : 0,
    (n) => [n ? some(n, "commit", "commits") : "Something new", "on GitHub, to get"],
  );
  add(
    "checks",
    "needs",
    (r) => dealtWith(r)?.checks?.all.filter((c) => c.state === "failed").length ?? 0,
    (n) => [some(n, "check", "checks"), "failed"],
  );
  add("requests", "new", requestsIn, (n) => [
    some(n, "pull request", "pull requests"),
    "to look at",
  ]);
  add(
    "original",
    "new",
    (r) => {
      const original = dealtWith(r)?.original;
      return original?.brings ? (original.fresh ?? 0) : 0;
    },
    (n, { length }) => [
      some(n, "commit", "commits"),
      length === 1 ? "new in its original" : "new in their originals",
    ],
  );
  add(
    "version",
    "good",
    (r) => (r.isNew ? 1 : 0),
    (n, [first]) =>
      n === 1
        ? [first?.about?.releases[0]?.name ?? "", "new from what you follow"]
        : [some(n, "version", "versions"), "new from what you follow"],
  );
  return waits;
}

/** When something was done: the day and the time; the year in place of the time, where it is another. */
export function when(iso: string): string {
  const at = new Date(iso);
  const sameYear = at.getFullYear() === new Date().getFullYear();
  return at.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    ...(sameYear ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : { year: "numeric" }),
  });
}
