import {
  type AboutGitHub,
  type Coming,
  type GitHubRefusal,
  type GitHubResult,
  HOME_ITSELF,
  type PartGitHub,
  type Repositories,
  type Repository,
  type SharedLook,
  type Standing,
  shareLook,
  useNewest,
  usePart,
  useShared,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { askAt, hereIn, type InAll, inAll, kept, lookAt, onStood, tell } from "./stood";

// WHAT THE PAGE KNOWS of the repositories, asked of the engine. The repositories' folders are not watched:
// while the page is looked at, they are looked at again every so often, and when the window is
// come back to. GitHub is asked at most every few minutes.

/** How often the repositories are looked at while their page is. */
export const AGAIN_MS = 20_000;
/** How long GitHub's answer holds; and how long it is let be when it did not answer. */
const HOLDS_MS = 5 * 60_000;
const LET_BE_MS = 60_000;

function useGitHub() {
  const { github } = usePart();
  if (!github) throw new Error("The part GitHub is given no repositories");
  return github;
}

/** One of the list, or the home itself, with what it is called on screen. */
export type Listed = Repository & { title: string };

/**
 * The home itself, where it is on GitHub, before all it holds; then those with files, the one added last
 * first, and those only followed after them. One on its way that is new stands on top of the list, where
 * it will stand; one on the list already comes in its place.
 */
export function inTheirOrder(
  { home, repositories }: Pick<Repositories, "home" | "repositories">,
  coming: Coming | null = null,
): Listed[] {
  const added = repositories.toReversed().map((p) => ({ ...p, title: p.name }));
  const one = (name: string, title: string, link: string, here: boolean) =>
    ({ name, title, link, here, followed: false }) satisfies Listed;
  return [
    ...(home ? [one(HOME_ITSELF, home.name, home.link, true)] : []),
    ...(coming && !added.some((p) => p.name === coming.name)
      ? [one(coming.name, coming.name, coming.link, false)]
      : []),
    ...added.filter((p) => !p.followed),
    ...added.filter((p) => p.followed),
  ];
}

/** The repositories as the engine tells them, at every step of one on its way; `round` is when they were last looked at again. */
export function useRepositories() {
  const asked = useGitHub();
  const [now, setNow] = useState<Repositories | null>(null);
  const [unread, setUnread] = useState<GitHubRefusal | null>(null);
  const [round, setRound] = useState(() => Date.now());
  /** Of all that say how they stand, the last to begin: a look begun before one arrived would take it off the page again. */
  const turn = useRef(0);
  const look = useCallback(async () => {
    const mine = ++turn.current;
    const began = Date.now();
    const r = await asked.all();
    if (mine === turn.current) {
      if (r.ok) setNow(r.value);
      setUnread(r.ok ? null : r.reason);
    }
    setRound(began);
  }, [asked]);
  useEffect(() => {
    void look();
    const again = () => void look();
    const timer = setInterval(() => document.visibilityState === "visible" && again(), AGAIN_MS);
    window.addEventListener("focus", again);
    const quiet = asked.onChange((told) => {
      turn.current++;
      setNow(told);
      setUnread(null);
    });
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", again);
      quiet();
    };
  }, [asked, look]);
  /** The one that did not come is let go of: at once here, the engine hears of it on the way. */
  const letGo = useCallback(() => {
    setNow((was) => was && { ...was, failed: null });
    void asked.stop().then(look);
  }, [asked, look]);
  return { asked, now, unread, look, letGo, round };
}

/** How often the count at the tab is made anew. */
const COUNT_MS = 60_000;

/** One for each home, however many show it. */
const counts = new Map<string, SharedLook<InAll>>();

/** The one count of a home. */
export function countOf(github: PartGitHub, home: string): SharedLook<InAll> {
  const there = counts.get(home);
  if (there) return there;
  /** Those counted; none, until all of them were looked at once. */
  let names: string[] | null = null;
  let last: InAll | null = null;
  /** An answer somebody was given since then will do. */
  let since = 0;
  const count = (these: string[]): InAll => {
    const now = inAll(home, these);
    last = last ? kept(last, now) : now;
    return last;
  };
  const shared = shareLook<InAll>(
    async () => {
      // what the page or the deck saw in their last round is new enough
      since = Math.max(since, Date.now() - AGAIN_MS);
      const r = await github.all();
      if (!r.ok) return null;
      const here = hereIn(r.value);
      for (const name of here) await lookAt(github, home, name, since);
      names = here;
      return count(here);
    },
    (again, say) => {
      const timer = setInterval(() => document.visibilityState === "visible" && again(), COUNT_MS);
      const back = () => {
        since = Date.now();
        again();
      };
      window.addEventListener("focus", back);
      const deaf = onStood(() => names && say(count(names)));
      // while one is on its way every step of it is told; what waits is counted again when it is there
      const quiet = github.onChange((now) => !now.coming && again());
      return () => {
        clearInterval(timer);
        window.removeEventListener("focus", back);
        deaf();
        quiet();
      };
    },
  );
  counts.set(home, shared);
  return shared;
}

/**
 * What waits, for the tab and the deck's menu: there whatever page is looked at, so it asks this
 * computer's own git alone, and seldom, and only about those nobody else has just looked at. What
 * GitHub said last is known there; the page asks GitHub.
 */
export function useWaiting(): InAll | null {
  const asked = useGitHub();
  return useShared(countOf(asked, usePart().home.key));
}

/** Whether GitHub is to be asked again. */
export const isOld = (there: Standing["there"]) =>
  !there || Date.now() - there.at > (there.why ? LET_BE_MS : HOLDS_MS);

/** How one repository stands: what this computer knows first, then with what GitHub says. Where it stands as before, it is the same as before. */
export function useStanding(name: string, here: boolean, round: number) {
  const asked = useGitHub();
  const { home } = usePart();
  const [standing, setStanding] = useState<Standing | null>(null);
  const [why, setWhy] = useState<GitHubRefusal | null>(null);
  const show = useCallback((r: GitHubResult<Standing>) => {
    if (r.ok) setStanding((was) => kept(was, r.value));
    setWhy(r.ok ? null : r.reason);
  }, []);
  const take = useCallback(
    (r: GitHubResult<Standing>) => {
      tell(home.key, name, r);
      show(r);
    },
    [home.key, name, show],
  );
  useEffect(() => {
    if (!here) return;
    let gone = false;
    void (async () => {
      const known = await lookAt(asked, home.key, name, round);
      if (gone) return;
      show(known);
      if (!known.ok || !isOld(known.value.there)) return;
      const told = await askAt(asked, home.key, name);
      if (!gone) show(told);
    })();
    return () => {
      gone = true;
    };
  }, [asked, home.key, name, here, round, show]);
  return { standing: here ? standing : null, why: here ? why : null, take };
}

/** Hands on what is known of a repository, whenever it is another than before: the page puts them together. */
export function useKnown(
  name: string,
  standing: Standing | null,
  about: AboutGitHub | null,
  known: (name: string, standing: Standing | null, about: AboutGitHub | null) => void,
) {
  useEffect(() => known(name, standing, about), [name, standing, about, known]);
}

/** The versions of what is followed that were seen, by the repository's link: kept on this computer, for each home. */
type Seen = Record<string, string>;
const seenKey = (home: string) => `myux.github.versions.${home}`;
export function seenVersions(home: string): Seen {
  try {
    return JSON.parse(localStorage.getItem(seenKey(home)) ?? "{}") as Seen;
  } catch {
    return {};
  }
}
/** Whether its last version is another than the one seen; the one there is when one begins to follow is no news. */
export function isUnseen(seen: Seen, link: string, about: AboutGitHub | null): boolean {
  const last = about?.releases[0]?.name;
  return last !== undefined && seen[link] !== undefined && seen[link] !== last;
}

export function useSeen(home: string) {
  const key = seenKey(home);
  const [seen, setSeen] = useState(() => seenVersions(home));
  const see = useCallback(
    (link: string, version: string) =>
      setSeen((was) => {
        if (was[link] === version) return was;
        const now = { ...was, [link]: version };
        localStorage.setItem(key, JSON.stringify(now));
        return now;
      }),
    [key],
  );
  return { seen, see };
}

/** Hands on whether GitHub said what it knows of a repository, or why not. */
export function useTold(
  about: AboutGitHub | null,
  why: GitHubRefusal | null,
  tell: (why: GitHubRefusal | null) => void,
) {
  useEffect(() => {
    if (about || why) tell(why);
  }, [about, why, tell]);
}

/**
 * What GitHub knows of one repository beside its commits. The engine is asked at every round, and
 * asks GitHub when its last answer is old; at once, when what waited here has just been pushed.
 */
export function useAbout(name: string, on: boolean, round: number, standing: Standing | null) {
  const asked = useGitHub();
  const [about, setAbout] = useState<AboutGitHub | null>(null);
  const [why, setWhy] = useState<GitHubRefusal | null>(null);
  const waited = useRef(0);
  const toPush = standing?.toPush ?? 0;
  const newest = useNewest();
  const ask = useCallback(
    async (now: boolean) => {
      const r = await newest(() => asked.about(name, now));
      if (!r) return;
      if (r.ok) setAbout((was) => kept(was, r.value));
      setWhy(r.ok ? null : r.reason);
    },
    [asked, name, newest],
  );
  useEffect(() => {
    if (!on) return;
    const pushed = waited.current > 0 && toPush === 0;
    waited.current = toPush;
    // a round is a reason to look again
    void round;
    void ask(pushed);
  }, [ask, on, round, toPush]);
  /** Asked at once, whatever its last answer was. */
  const again = useCallback(() => void ask(true), [ask]);
  return { about, why, again };
}
