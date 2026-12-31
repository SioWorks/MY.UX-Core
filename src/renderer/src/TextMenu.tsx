import { Menu, type MenuItem, shortcutLabel, useModel } from "@myux/kit";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  fieldOwner,
  isTextField,
  ownerOf,
  paragraphAt,
  type TextField,
  type TextOwner,
} from "../../kit/texts";
import { myux } from "./myux";

// A RIGHT-CLICK ON A TEXT, anywhere in MY.UX: Copy, Paste and Correct where one writes; Copy where
// one only reads. It works on what is chosen, and where nothing is, on the paragraph under the
// pointer, which lies in light so that it is seen what is meant. A right-click that somebody else
// answered — a file's row, its colours — is left to them.

type Act = "copy" | "paste" | "correct";
type Light = { places: DOMRect[]; whole: boolean };
type Asked = {
  x: number;
  y: number;
  /** The words meant; empty on an empty line. */
  words: string;
  light: Light;
  items: Act[];
  paste?: () => void;
  correct?: () => void;
  /** Gives the field its keys and its choice back. */
  back?: () => void;
};

/** What one reads as a piece. */
const PIECES = "p, li, pre, blockquote, h1, h2, h3, h4, h5, h6, dd, dt, td, th, figcaption";
/** What is pressed or chosen is no text to copy. */
const PRESSED = "button, select, label, summary, nav, [role='menu'], [role='tab'], [draggable]";
const HOLDS = "button, input, select, textarea";

const line = {
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const sign = (inside: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {inside}
  </svg>
);
const SIGNS: Record<Act, ReactNode> = {
  copy: sign(
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" {...line} />
      <path d="M15.5 5.5a2 2 0 0 0-2-2h-7a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2" {...line} />
    </>,
  ),
  paste: sign(
    <>
      <rect x="5" y="5" width="14" height="15.5" rx="2.5" {...line} />
      <path d="M9 3.5h6v3H9z" {...line} />
    </>,
  ),
  correct: sign(<path d="M4 6h13M4 11h7M4 16h5m3.5.5 3 3 5.5-7" {...line} />),
};

/** How far from the pointer the menu may open. */
const FAR = 90;

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2;

/** As much of these places as is in view, one frame round all of them where they are one paragraph. */
function lit(places: DOMRect[], frame: DOMRect, whole: boolean): Light {
  const seen = (l: number, t: number, r: number, b: number) => {
    const [left, top] = [Math.max(l, frame.left), Math.max(t, frame.top)];
    const [right, bottom] = [Math.min(r, frame.right), Math.min(b, frame.bottom)];
    return right > left && bottom > top ? [new DOMRect(left, top, right - left, bottom - top)] : [];
  };
  if (!places.length) return { places: [], whole };
  if (!whole)
    return { places: places.flatMap((p) => seen(p.left, p.top, p.right, p.bottom)), whole };
  const of = (side: (r: DOMRect) => number, most: (...n: number[]) => number) =>
    most(...places.map(side));
  return {
    places: seen(
      of((r) => r.left, Math.min) - 6,
      of((r) => r.top, Math.min) - 2,
      of((r) => r.right, Math.max) + 6,
      of((r) => r.bottom, Math.max) + 2,
    ),
    whole,
  };
}

/** In a field, or an editor. `was`: what was chosen before the press, which a Mac's own right-click changes. */
function askedIn(
  owner: TextOwner,
  was: [number, number],
  x: number,
  y: number,
  hidden: boolean,
): Asked {
  const text = owner.text();
  const still = owner.still();
  const point = owner.at(x, y) ?? was[1];
  const chosen = was[0] < was[1] && point >= was[0] && point <= was[1];
  const [from, to] = chosen ? was : paragraphAt(text, point);
  const [a, b] = chosen ? was : [point, point];
  owner.choose(a, b);
  const words = text.slice(from, to);
  return {
    x,
    y,
    words: hidden ? "" : words,
    light:
      words && !hidden
        ? lit(owner.places(from, to), owner.frame(), !chosen)
        : { places: [], whole: true },
    // a key is pasted in and never copied out
    items: hidden
      ? ["paste"]
      : [
          "copy",
          ...(still ? [] : ["paste" as const]),
          ...(!still && owner.correct ? ["correct" as const] : []),
        ],
    paste: still
      ? undefined
      : () =>
          void myux.clipboard.read().then((words) => {
            if (words) owner.put(words, a, b);
          }),
    correct: owner.correct && words ? () => owner.correct?.(from, to) : undefined,
    back: () => owner.choose(a, b),
  };
}

const everywhere = () => new DOMRect(0, 0, window.innerWidth, window.innerHeight);

/** On what is only read: the words chosen there, or the piece under the pointer. */
function askedOn(target: Element, was: Range | null, x: number, y: number): Asked | null {
  const choice = window.getSelection();
  if (was && [...was.getClientRects()].some((r) => inside(r, x, y))) {
    choice?.removeAllRanges();
    choice?.addRange(was);
    const words = choice?.toString() ?? "";
    return words.trim()
      ? { x, y, words, light: { places: [], whole: false }, items: ["copy"] }
      : null;
  }
  if (target.closest(PRESSED)) return null;
  const piece = target.closest<HTMLElement>(PIECES);
  // biome-ignore lint/performance/useDomNodeTextContent: as it is seen, its lines kept apart
  const words = piece?.querySelector(HOLDS) ? "" : (piece?.innerText.trim() ?? "");
  if (!piece || !words) return null;
  // a Mac has chosen the word under the pointer by now: it was not asked for
  choice?.removeAllRanges();
  return {
    x,
    y,
    words,
    light: lit([piece.getBoundingClientRect()], everywhere(), true),
    items: ["copy"],
  };
}

export function TextMenu() {
  const model = useModel("correct");
  const [asked, setAsked] = useState<Asked | null>(null);
  const [copied, setCopied] = useState(false);
  /** What was chosen when the pointer came down: in a field, and on the page. Undefined once a key was pressed since: then it is what is chosen now that counts. */
  const before = useRef<{ field: Element; chosen: [number, number] } | Range | null | undefined>(
    undefined,
  );

  useEffect(() => {
    const ownerAt = (target: Element): [TextOwner, Element] | null => {
      const owner = ownerOf(target);
      if (owner) return [owner, target.closest("textarea, input, .cm-editor") ?? target];
      const field = target.closest("textarea, input");
      return isTextField(field) ? [fieldOwner(field), field] : null;
    };
    const chosenAt = (target: EventTarget | null) => {
      const at = target instanceof Element ? ownerAt(target) : null;
      if (at) return { field: at[1], chosen: at[0].chosen() };
      const choice = window.getSelection();
      return choice?.rangeCount && !choice.isCollapsed ? choice.getRangeAt(0).cloneRange() : null;
    };
    const press = (e: PointerEvent) => {
      before.current = chosenAt(e.target);
    };
    // the keys choose words too, and have a key for this menu
    const typed = () => {
      before.current = undefined;
    };
    const ask = (e: MouseEvent) => {
      if (e.defaultPrevented || !(e.target instanceof Element)) return;
      const at = ownerAt(e.target);
      const had = before.current === undefined ? chosenAt(e.target) : before.current;
      const next = at
        ? askedIn(
            at[0],
            had && !(had instanceof Range) && had.field === at[1] ? had.chosen : at[0].chosen(),
            e.clientX,
            e.clientY,
            (at[1] as TextField).type === "password",
          )
        : askedOn(e.target, had instanceof Range ? had : null, e.clientX, e.clientY);
      if (!next) return;
      e.preventDefault();
      setCopied(false);
      setAsked(next);
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", typed, true);
    window.addEventListener("contextmenu", ask);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", typed, true);
      window.removeEventListener("contextmenu", ask);
    };
  }, []);

  const close = useCallback(() => setAsked(null), []);
  // what it points at moved: it is asked for again where it is now
  useEffect(() => {
    if (!asked) return;
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [asked, close]);

  if (!asked) return null;
  // under the paragraph it means, not over it, unless that is far from the pointer
  const under = asked.light.whole ? Math.max(0, ...asked.light.places.map((p) => p.bottom)) : 0;
  const at = { x: asked.x, y: under > asked.y && under < asked.y + FAR ? under + 6 : asked.y };
  const act = (what: Act) => {
    if (what === "copy") {
      void navigator.clipboard.writeText(asked.words).then(() => {
        // the light says it, and the menu goes
        setCopied(true);
        setTimeout(() => setAsked((now) => (now === asked ? null : now)), 260);
      }, close);
      return;
    }
    close();
    if (what === "paste") asked.paste?.();
    else asked.correct?.();
  };
  const all: Record<Act, MenuItem<Act>> = {
    copy: {
      act: "copy",
      name: copied ? "Copied" : "Copy",
      icon: SIGNS.copy,
      side: shortcutLabel("mod+c"),
      disabled: !asked.words,
    },
    paste: { act: "paste", name: "Paste", icon: SIGNS.paste, side: shortcutLabel("mod+v") },
    correct: {
      act: "correct",
      name: "Correct",
      icon: SIGNS.correct,
      side: model ? `${model.aiName} · ${model.name}` : "needs a key",
      disabled: !asked.correct,
    },
  };
  return (
    <>
      {createPortal(
        // what is chosen shows itself; the light is for a paragraph, and says that a copy was made
        (asked.light.whole || copied) &&
          asked.light.places.map((p) => (
            <div
              key={`${p.x} ${p.y}`}
              className={`mx-meant${asked.light.whole ? " whole" : ""}${copied ? " done" : ""}`}
              style={{ left: p.x, top: p.y, width: p.width, height: p.height }}
            />
          )),
        document.body,
      )}
      <Menu
        key={`${asked.x} ${asked.y}`}
        quiet
        of="this text"
        at={at}
        items={asked.items.map((i) => all[i])}
        close={close}
        act={act}
      />
    </>
  );
}
