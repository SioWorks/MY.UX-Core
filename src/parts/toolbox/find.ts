import {
  type Finds,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type LookedAt,
  type LookFor,
  onGitHub,
  partsOf,
  REFUSED,
  type Toolbox,
  usePart,
} from "@myux/kit";
import { useEffect, useRef, useState } from "react";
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
/** Why nothing is to be seen there, in words. */
const whyNot = (reason: GitHubRefusal) =>
  reason === "missing" ? "There is no skill and no plugin in it." : GITHUB_REFUSED[reason];

export function useFinder(onTaken: (id: string) => void) {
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
  /** The look that was asked for last: an older one that comes late is passed over. */
  const last = useRef(0);
  const change = (to: Partial<Left>) =>
    setNow((was) => {
      const next = { ...was, ...to };
      left.set(home.key, next);
      return next;
    });

  const { words } = now;
  // searched once the words changed, and at no other time
  useEffect(() => {
    let isOver = false;
    const soon = setTimeout(() => {
      void skills?.find(words).then((r) => {
        if (!isOver && r.ok) change({ finds: r.value });
      });
    }, REST);
    return () => {
      isOver = true;
      clearTimeout(soon);
    };
  }, [words, skills]);

  const lookAt = async (wanted: LookFor, as = keyOf(wanted)) => {
    const mine = ++last.current;
    // one inside what is looked at is still the same that was asked for
    const key = "inner" in wanted && now.looking.state === "here" ? now.looking.key : as;
    setNo(null);
    change({ looking: { state: "busy", key }, parts: [] });
    const r = await skills?.lookAt(wanted);
    if (!r || mine !== last.current) return;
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
    if (!r.ok)
      return setNo(
        r.reason === "exists"
          ? "Something else of that name is borrowed already. Take that out first."
          : REFUSED[r.reason],
      );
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
  return shown.of === "add" || lookFor(box, shown)?.key === looking.key ? looking.at : null;
}
