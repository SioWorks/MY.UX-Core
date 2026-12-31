import {
  type Finds,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type LookedAt,
  type LookFor,
  onGitHub,
  partsOf,
  REFUSED,
  type Refusal,
  type Toolbox,
  usePart,
} from "@myux/kit";
import { useEffect, useState } from "react";
import { type Shown, useToolbox } from "./box";
import { useWaits } from "./waits";

// FROM GITHUB: the link that was pasted, the words that are searched and what was found of them, the one that
// is looked at, and which of its parts are to be taken. All of it stays while other pages are open, until
// something else is looked at.

export type Looking =
  | { state: "none" }
  | { state: "busy"; key: string }
  | { state: "no"; key: string; said: string }
  | { state: "here"; key: string; at: LookedAt };
type Left = {
  link: string;
  words: string;
  finds: Finds | null;
  looking: Looking;
  parts: string[];
};
const NOTHING: Left = { link: "", words: "", finds: null, looking: { state: "none" }, parts: [] };

/** How it was left, for each home. */
const left = new Map<string, Left>();
/** The page that shows it now: an answer may come after the page was left, and reaches the one opened since. */
let shows: ((now: Left) => void) | null = null;
/** The look that was asked for last: an older one that comes late is passed over. */
let last = 0;
/** How long typing rests before the list is searched. */
const REST = 140;

const keyOf = (wanted: LookFor) => Object.entries(wanted)[0]?.join(":") ?? "";
/** What has to be looked at for this to be shown: one on the list, or what is new in one that is held; and what tells it from any other look, a state from the one before it too. */
export function lookFor(box: Toolbox, shown: Shown): { wanted: LookFor; key: string } | null {
  if (shown.of === "waiting") {
    const wanted = { link: shown.link };
    return { wanted, key: keyOf(wanted) };
  }
  if (shown.of !== "news") return null;
  const news = box.sets.find((s) => s.held?.box === shown.box)?.held?.news;
  const wanted = { news: shown.box };
  return news ? { wanted, key: `${keyOf(wanted)}:${news.commit}` } : null;
}
/** A folder with more in it than one brings into a home. */
export const TOO_BIG = "It's too big. MY.UX takes up to 30 MB and 2,000 files.";
/** Why nothing is to be seen there, in words. */
const whyNot = (reason: GitHubRefusal) =>
  reason === "missing"
    ? "There's no skill and no plugin in it."
    : reason === "too-large"
      ? TOO_BIG
      : GITHUB_REFUSED[reason];
/** Why it was not taken. */
const whyNotTaken = (reason: Refusal) =>
  reason === "exists"
    ? "You already took something else with that name. Remove that first."
    : reason === "same-name"
      ? "Two of these have the same name. Take only one of them."
      : reason === "too-large"
        ? TOO_BIG
        : REFUSED[reason];

/** `isAdding`: the search stands there. The list is large, and read for nobody else. */
export function useFinder(onTaken: (id: string) => void, isAdding: boolean) {
  const { home, skills } = usePart();
  const { again: lookAgain } = useToolbox();
  const { again: countAgain } = useWaits();
  const again = () => {
    lookAgain();
    countAgain();
  };
  const [now, setNow] = useState<Left>(() => left.get(home.key) ?? NOTHING);
  const [taking, setTaking] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  useEffect(() => {
    shows = setNow;
    return () => {
      if (shows === setNow) shows = null;
    };
  }, []);
  const change = (to: Partial<Left>) => {
    const next = { ...(left.get(home.key) ?? NOTHING), ...to };
    left.set(home.key, next);
    shows?.(next);
  };

  const { words } = now;
  // searched once it is opened and once the words changed, and at no other time
  useEffect(() => {
    if (!isAdding) return;
    let isOver = false;
    const soon = setTimeout(
      () => {
        void skills?.find(words).then((r) => {
          if (!isOver && r.ok) change({ finds: r.value });
        });
      },
      words ? REST : 0,
    );
    return () => {
      isOver = true;
      clearTimeout(soon);
    };
  }, [words, skills, isAdding]);

  const lookAt = async (wanted: LookFor, as = keyOf(wanted)) => {
    const mine = ++last;
    // one inside what is looked at is still the same that was asked for
    const key = "inner" in wanted && now.looking.state === "here" ? now.looking.key : as;
    setNo(null);
    change({ looking: { state: "busy", key }, parts: [] });
    const r = await skills?.lookAt(wanted);
    if (!r || mine !== last) return;
    if (!r.ok) return change({ looking: { state: "no", key, said: whyNot(r.reason) } });
    const at = r.value;
    const all = at.set ? partsOf(at.set) : [];
    // what was taken before is chosen again; one that is a single thing is wanted, or it would not be looked at
    const parts = at.held
      ? all.filter((p) => at.held?.parts.includes(p))
      : all.length === 1
        ? all
        : [];
    change({ looking: { state: "here", key, at }, parts });
  };

  const take = async (parts: string[] | null) => {
    setTaking(true);
    setNo(null);
    const r = await skills?.take(parts);
    setTaking(false);
    if (!r) return;
    if (!r.ok) return setNo(whyNotTaken(r.reason));
    // it was looked at to be taken: the next look is a new one
    change({ looking: { state: "none" }, parts: [] });
    again();
    onTaken(r.value);
  };

  return {
    ...now,
    taking,
    no,
    say: (to: string) => change({ words: to }),
    sayLink: (to: string) => change({ link: to }),
    /** Pasted as a whole, a link to GitHub is looked at at once; anything else is only text. */
    paste: (text: string) => {
      // without its beginning it has room in the field, and says the same
      const link = text.trim().replace(/^https?:\/\/(?:www\.)?(?=github\.com\/)/i, "");
      if (!onGitHub(link)) return false;
      change({ link });
      void lookAt({ link });
      return true;
    },
    lookAt,
    has: (part: string) => now.parts.includes(part),
    turn: (part: string) =>
      change({
        parts: now.parts.includes(part)
          ? now.parts.filter((p) => p !== part)
          : [...now.parts, part],
      }),
    choose: (parts: string[]) => change({ parts }),
    take: () => take(now.parts),
    /** The same parts that are held, as they are now. */
    takeNews: () => take(null),
  };
}
export type Finder = ReturnType<typeof useFinder>;
/** What is looked at now, if it is here and it is what is shown. */
export function lookedOf(box: Toolbox, { looking }: Finder, shown: Shown): LookedAt | null {
  if (looking.state !== "here") return null;
  // what is new in one that is held is no thing to be added
  if (shown.of === "add") return looking.at.news ? null : looking.at;
  return lookFor(box, shown)?.key === looking.key ? looking.at : null;
}
