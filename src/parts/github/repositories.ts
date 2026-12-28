import {
  type AboutGitHub,
  type GitHubRefusal,
  HOME_ITSELF,
  type Repositories,
  type Standing,
  useNewest,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { isNew } from "./words";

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

/** The repositories as the engine tells them, at every step of one on its way; `round` counts each time they are looked at again. */
export function useRepositories() {
  const asked = useGitHub();
  const [now, setNow] = useState<Repositories | null>(null);
  const [unread, setUnread] = useState<GitHubRefusal | null>(null);
  const [round, setRound] = useState(0);
  const look = useCallback(async () => {
    const r = await asked.all();
    if (r.ok) setNow(r.value);
    setUnread(r.ok ? null : r.reason);
    setRound((n) => n + 1);
  }, [asked]);
  useEffect(() => {
    void look();
    const again = () => void look();
    const timer = setInterval(() => document.visibilityState === "visible" && again(), AGAIN_MS);
    window.addEventListener("focus", again);
    const quiet = asked.onChange(setNow);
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

/** Said when a repository stands otherwise than it did: the count at the tab follows at once. */
const STOOD = "myux:github:stood";
const stood = new Map<string, string>();
export function tell(name: string, { toCommit, toPush, there }: Standing): void {
  const now = JSON.stringify([toCommit, toPush, there]);
  if (stood.get(name) === now) return;
  stood.set(name, now);
  window.dispatchEvent(new Event(STOOD));
}

/** How often the count at the tab is made anew. */
const COUNT_MS = 60_000;

/** What waits in all repositories together, and in how many. */
export type InAll = { where: number; files: number; commits: number; fresh: boolean };

/**
 * What waits, for the tab and the deck's menu: there whatever page is looked at, so it asks this
 * computer's own git alone, and seldom. What GitHub said last is known there; the page asks GitHub.
 */
export function useWaiting(): InAll | null {
  const asked = useGitHub();
  const [waiting, setWaiting] = useState<InAll | null>(null);
  const newest = useNewest();
  const look = useCallback(async () => {
    const now = await newest(async () => {
      const r = await asked.all();
      if (!r.ok) return null;
      const here = r.value.repositories.filter((p) => p.here && !p.followed).map((p) => p.name);
      if (r.value.home) here.unshift(HOME_ITSELF);
      const all: InAll = { where: 0, files: 0, commits: 0, fresh: false };
      for (const name of here) {
        const stands = await asked.stand(name);
        if (!stands.ok) continue;
        const { toCommit, toPush } = stands.value;
        const fresh = isNew(stands.value);
        if (toCommit || toPush || fresh) all.where += 1;
        all.files += toCommit;
        all.commits += toPush;
        all.fresh ||= fresh;
      }
      return all;
    });
    if (now) setWaiting(now);
  }, [asked, newest]);
  useEffect(() => {
    void look();
    const again = () => void look();
    const timer = setInterval(() => document.visibilityState === "visible" && again(), COUNT_MS);
    window.addEventListener("focus", again);
    window.addEventListener(STOOD, again);
    // while one is on its way every step of it is told; what waits is counted again when it is there
    const quiet = asked.onChange((now) => !now.coming && again());
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", again);
      window.removeEventListener(STOOD, again);
      quiet();
    };
  }, [asked, look]);
  return waiting;
}

/** Whether GitHub is to be asked again. */
export const isOld = (there: Standing["there"]) =>
  !there || Date.now() - there.at > (there.why ? LET_BE_MS : HOLDS_MS);

/** How one repository stands: what this computer knows first, then with what GitHub says. */
export function useStanding(name: string, here: boolean, round: number) {
  const asked = useGitHub();
  const [standing, setStanding] = useState<Standing | null>(null);
  const [why, setWhy] = useState<GitHubRefusal | null>(null);
  const take = useCallback(
    (r: Awaited<ReturnType<typeof asked.stand>>) => {
      if (r.ok) {
        setStanding(r.value);
        tell(name, r.value);
      }
      setWhy(r.ok ? null : r.reason);
    },
    [name],
  );
  useEffect(() => {
    if (!here) return;
    let gone = false;
    void (async () => {
      const known = await asked.stand(name);
      if (gone) return;
      take(known);
      if (!known.ok || !isOld(known.value.there)) return;
      const told = await asked.ask(name);
      if (!gone) take(told);
    })();
    return () => {
      gone = true;
    };
  }, [asked, name, here, round, take]);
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
      if (r.ok) setAbout(r.value);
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
