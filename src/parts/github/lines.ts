import { type AboutGitHub, type Repository, when } from "@myux/kit";
import {
  checksInShort,
  dealtWith,
  endsAtOriginal,
  isNew,
  newThere,
  onTheLine,
  requestsIn,
  some,
  type Told,
  type Waiting,
} from "./words";

// EVERY REPOSITORY AS A LINE through the same three places — in the home, on GitHub, out in the
// world — with what waits standing where it waits. What the deck draws of them. Pure.

/** One repository of the list, with what is known of it so far. */
export type Each = Told & Repository;

export type Tone = "now" | "needs" | "good" | null;

/** Something that waits in a repository: what it is, and what is known of it. */
export type Wait = {
  what: Exclude<Waiting["what"], "original">;
  /** "6 files to commit". */
  say: string;
  /** What it is about, where that is known: the files, the check. */
  more: string;
  /** What its button is called. */
  act: string;
  tone: Exclude<Tone, null>;
};

export type Line = {
  name: string;
  title: string;
  /** In the home: files that wait, nothing, or the repository itself is not here; null for one only followed. */
  home: number | "away" | null;
  /** Commits on their way there, and back: a number, or some. */
  push: number;
  fresh: number | "some";
  way: { words: string; tone: Tone } | null;
  /** On GitHub, the most pressing first. */
  hub: { state: "failed" | "waits" | "running" | "passed" | "rest" | "new"; many: number };
  /** Out in the world: null, where nothing of it is known to be. */
  out: { name: string; since: string; kind: "there" | "broken" | "coming" } | null;
  beyond: { words: string; tone: Tone } | null;
  /** The one dealt with first, first. */
  waits: Wait[];
};

/** How many files are named. */
const FILES = 2;
const named = (files: readonly string[], many: number): string => {
  const first = files.slice(0, FILES).map((f) => f.replace(/\/$/, "").split("/").pop() ?? f);
  const left = many - first.length;
  return first.length && left > 0 ? `${first.join(", ")} and ${left} more` : first.join(", ");
};

const day = (iso: string) => when(Date.parse(iso), Date.now());

/** What it ends at, and since when, in as few words as there is room for. */
function outOf(about: AboutGitHub): Line["out"] {
  const { live, original, releases } = about;
  if (original && endsAtOriginal(about))
    return { name: original.name, since: newThere(original.fresh) ?? "", kind: "there" };
  if (live) {
    const since = live.since ? day(live.since) : "";
    if (live.next === "failed")
      return { name: live.name, since: since && `still from ${since}`, kind: "broken" };
    if (live.next === "running")
      return { name: live.name, since: "a newer one is coming", kind: "coming" };
    const said = live.newest === null || !since ? "" : live.newest ? "since" : "older, of";
    return { name: live.name, since: said && `${said} ${since}`, kind: "there" };
  }
  const [last] = releases;
  return last ? { name: last.name, since: `since ${day(last.when)}`, kind: "there" } : null;
}

function waitsOf(each: Each): Wait[] {
  const { standing, about, isNew: isNews } = each;
  const waits: Wait[] = [];
  const add = (
    what: Wait["what"],
    tone: Wait["tone"],
    say: string,
    more: string,
    act: string,
  ): void => {
    waits.push({ what, tone, say, more, act });
  };
  if (standing?.toCommit) {
    const { toCommit, files } = standing;
    add(
      "commit",
      "now",
      `${some(toCommit, "file", "files")} to commit`,
      named(files, toCommit),
      "Commit",
    );
  }
  if (standing?.toPush)
    add("push", "now", `${some(standing.toPush, "commit", "commits")} to push`, "", "Push");
  const checks = dealtWith(each)?.checks;
  if (checks?.state === "failed") {
    const failed = checks.all.filter((c) => c.state === "failed").map((c) => c.name);
    add("checks", "needs", checksInShort(checks), failed.slice(0, FILES).join(", "), "See why");
  }
  const requests = requestsIn(each);
  if (requests)
    add(
      "requests",
      "now",
      `${some(requests, "pull request", "pull requests")} to look at`,
      "",
      "Look",
    );
  if (standing && isNew(standing)) {
    const fresh = standing.there?.why ? null : standing.there?.fresh;
    add(
      "newest",
      "now",
      fresh ? `${fresh.toLocaleString()} new on GitHub` : "New on GitHub",
      "",
      "Get them",
    );
  }
  const version = about?.releases[0]?.name;
  if (isNews && version) add("version", "good", `${version} is out`, "", "What's new");
  return waits;
}

export function lineOf(each: Each): Line {
  const { name, title, here, followed, standing, about, isNew: isNews } = each;
  const waits = waitsOf(each);
  const away = !here && !followed;
  const push = standing?.toPush ?? 0;
  const fresh =
    standing && isNew(standing) ? (!standing.there?.why && standing.there?.fresh) || "some" : 0;
  // one only followed has its version there, and no more
  const checks = (!followed && about?.checks) || null;
  const requests = requestsIn(each);
  const out = about && !followed ? outOf(about) : null;
  const last = about?.releases[0];
  return {
    name,
    title,
    home: followed ? null : away ? "away" : (standing?.toCommit ?? 0),
    push,
    fresh,
    way: away
      ? { words: "not on this computer", tone: null }
      : standing && (push || fresh)
        ? { words: onTheLine(standing), tone: "now" }
        : null,
    hub:
      checks?.state === "failed"
        ? { state: "failed", many: 0 }
        : requests
          ? { state: "waits", many: requests }
          : isNews
            ? { state: "new", many: 0 }
            : checks
              ? { state: checks.state, many: 0 }
              : { state: "rest", many: 0 },
    out,
    beyond: followed
      ? last
        ? {
            words: isNews ? `${last.name} is out` : `${last.name}, ${day(last.when)}`,
            tone: isNews ? "good" : null,
          }
        : null
      : out?.kind === "broken"
        ? { words: "didn't arrive", tone: "needs" }
        : out?.kind === "coming"
          ? { words: "on its way", tone: "now" }
          : checks?.state === "failed"
            ? { words: checksInShort(checks), tone: "needs" }
            : checks?.state === "running"
              ? { words: "checks running", tone: null }
              : null,
    waits,
  };
}

/** Those where something waits before the others; else as they come. */
export const waitingFirst = (lines: readonly Line[]): Line[] => [
  ...lines.filter((l) => l.waits.length),
  ...lines.filter((l) => !l.waits.length),
];

/** All of them as one line. */
export type Bundle = {
  commit: number;
  push: number;
  fresh: number | "some";
  failed: number;
  running: boolean;
  requests: number;
  versions: number;
  /** How many are out in the world. */
  live: number;
  /** Whether GitHub said that checks passed, and of none that they did not. */
  passed: boolean;
};

export function bundle(all: readonly Each[]): Bundle {
  const lines = all.map(lineOf);
  const sum = (of: (l: Line) => number) => lines.reduce((n, l) => n + of(l), 0);
  const many = (state: Line["hub"]["state"]) => lines.filter((l) => l.hub.state === state).length;
  const checks = all.flatMap(({ about, followed }) =>
    about?.checks && !followed ? [about.checks.state] : [],
  );
  return {
    commit: sum((l) => (typeof l.home === "number" ? l.home : 0)),
    push: sum((l) => l.push),
    fresh: lines.some((l) => l.fresh === "some")
      ? "some"
      : sum((l) => (l.fresh === "some" ? 0 : l.fresh)),
    failed: many("failed"),
    running: checks.includes("running"),
    requests: all.reduce((n, each) => n + requestsIn(each), 0),
    versions: all.filter((each) => each.isNew).length,
    live: all.filter(({ about, followed }) => !followed && about?.live).length,
    passed: checks.length > 0 && checks.every((state) => state === "passed"),
  };
}
