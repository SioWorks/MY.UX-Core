import {
  type AboutGitHub,
  type GitHubRefusal,
  type Repositories,
  type Standing,
  useNewest,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";

// WHAT THE PAGE KNOWS of the repositories, asked of the engine. The repositories' folders are not watched:
// while the page is looked at, they are looked at again every so often, and when the window is
// come back to. GitHub is asked at most every few minutes.

/** How often the repositories are looked at while their page is. */
const AGAIN_MS = 20_000;
/** How long GitHub's answer holds; and how long it is let be when it did not answer. */
const HOLDS_MS = 5 * 60_000;
const LET_BE_MS = 60_000;

function useAsked() {
  const { github } = usePart();
  if (!github) throw new Error("The part GitHub is given no repositories");
  return github;
}

/** The repositories as the engine tells them, at every step of one on its way; `round` counts each time they are looked at again. */
export function useRepositories() {
  const asked = useAsked();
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

const isOld = (there: Standing["there"]) =>
  !there || Date.now() - there.at > (there.why ? LET_BE_MS : HOLDS_MS);

/** How one repository stands: what this computer knows first, then with what GitHub says. */
export function useStanding(name: string, here: boolean, round: number) {
  const asked = useAsked();
  const [standing, setStanding] = useState<Standing | null>(null);
  const [why, setWhy] = useState<GitHubRefusal | null>(null);
  const take = useCallback((r: Awaited<ReturnType<typeof asked.stand>>) => {
    if (r.ok) setStanding(r.value);
    setWhy(r.ok ? null : r.reason);
  }, []);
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
export function useSeen(home: string) {
  const key = `myux.github.versions.${home}`;
  const [seen, setSeen] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, string>;
    } catch {
      return {};
    }
  });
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
  const asked = useAsked();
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
