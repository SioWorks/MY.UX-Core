import { type Piece, tokensIn } from "../shared/pieces";

// THE DROP: a correction, seen. The wrong words come loose, lean and fall out of the text; the right
// ones drop into their place, one after another in reading order, and the words after them make
// room. The text itself has changed at once, under it: this is drawn over the field, token by token,
// and taken away at the end. Every piece is an animation of its own; nothing here is waited for —
// a key, a press, a scroll ends it where the text already is.

type Place = { x: number; y: number; w: number; h: number };
type Laid = { place: Place; text: string }[];

const SPRING = "cubic-bezier(.2,.9,.2,1)";
/** All changes begin within this long, however many there are. */
const SPREAD = 1800;

/** What lies over a field wears its letters and its edges, so that it stands word for word where the field's words do. */
export function wear(over: HTMLElement, field: HTMLTextAreaElement): void {
  const { font, letterSpacing, padding } = getComputedStyle(field);
  Object.assign(over.style, { font, letterSpacing, padding });
  over.style.width = `${field.offsetWidth - scrollbar(field)}px`;
}

/** Words laid out unseen as the field lays them out; `done` takes them away again. */
function gauged(box: HTMLElement, field: HTMLTextAreaElement, words: string) {
  const gauge = document.createElement("div");
  gauge.className = "mx-gauge";
  wear(gauge, field);
  // a last line that is empty still has its height
  const node = document.createTextNode(`${words}\u200b`);
  gauge.append(node);
  box.append(gauge);
  return { node, done: () => gauge.remove() };
}

/** Where some of a field's words stand in the window. */
export function placesIn(
  box: HTMLElement,
  field: HTMLTextAreaElement,
  from: number,
  to: number,
): DOMRect[] {
  const { node, done } = gauged(box, field, field.value);
  const range = document.createRange();
  range.setStart(node, from);
  range.setEnd(node, to);
  const rects = [...range.getClientRects()].map(
    (r) => new DOMRect(r.x, r.y - field.scrollTop, r.width, r.height),
  );
  done();
  return rects;
}

/** Where every token of these words stands in the box, laid out as the field lays them out. */
function lay(box: HTMLElement, field: HTMLTextAreaElement, words: string[]): Laid {
  const { node, done } = gauged(box, field, words.join(""));
  const { left, top } = box.getBoundingClientRect();
  const range = document.createRange();
  let at = 0;
  const { paddingLeft, paddingTop } = getComputedStyle(field);
  let last: Place = {
    x: Number.parseFloat(paddingLeft),
    y: Number.parseFloat(paddingTop),
    w: 0,
    h: 0,
  };
  const laid = words.map((text) => {
    range.setStart(node, at);
    at += text.length;
    range.setEnd(node, at);
    const r = text ? range.getClientRects()[0] : undefined;
    // nothing there yet still has a place: the end of what stands before it
    last = r
      ? { x: r.left - left, y: r.top - top - field.scrollTop, w: r.width, h: r.height }
      : { x: last.x + last.w, y: last.y, w: 0, h: last.h };
    return { place: last, text };
  });
  done();
  return laid;
}

/** The width a field's scrollbar takes from its text. */
export function scrollbar(field: HTMLTextAreaElement): number {
  const { borderLeftWidth, borderRightWidth } = getComputedStyle(field);
  const edges = Number.parseFloat(borderLeftWidth) + Number.parseFloat(borderRightWidth);
  return Math.max(0, field.offsetWidth - field.clientWidth - edges);
}

const sameLine = (a: Place, b: Place) => Math.abs(a.y - b.y) < 2;
const width = (laid: Laid) => laid.reduce((sum, { place }) => sum + place.w, 0);

export type Drop = { done: Promise<void>; finish: () => void };

/**
 * Changes the text, and lets the change be seen. `change` puts the corrected text into the field
 * and has it drawn before it returns. Null where there is nothing to see: motion reduced, a change
 * of lines, no change in view.
 */
export function drop(
  box: HTMLElement,
  field: HTMLTextAreaElement,
  pieces: Piece[],
  change: () => void,
): Drop | null {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || pieces.some((p) => p.changed && /\n/.test(p.was + p.is))) {
    change();
    return null;
  }

  // each piece's own tokens, as they stood and as they stand
  const were = pieces.map((p) => (p.changed && p.was ? tokensIn(p.was) : [p.was]));
  const are = pieces.map((p) => (p.changed && p.is ? tokensIn(p.is) : [p.is]));
  const grouped = (laid: Laid, by: string[][]): Laid[] => {
    let at = 0;
    return by.map((g) => {
      at += g.length;
      return laid.slice(at - g.length, at);
    });
  };
  const before = grouped(lay(box, field, were.flat()), were);
  const [from, scrolled] = [box.offsetHeight, field.scrollTop];
  change();
  field.scrollTop = scrolled;
  const after = grouped(lay(box, field, are.flat()), are);
  const to = box.offsetHeight;
  const height = Math.max(from, to);

  const first = (laid: Laid[], k: number) => laid[k]?.[0]?.place as Place;
  const inView = (p: Place) => p.y + p.h > 0 && p.y < height;
  const changed = pieces
    .map((p, k) => (p.changed ? k : -1))
    .filter((k) => k >= 0 && (inView(first(before, k)) || inView(first(after, k))));
  if (!changed.length) return null;

  const stage = document.createElement("div");
  stage.className = "mx-stage";
  stage.style.font = getComputedStyle(field).font;
  stage.ariaHidden = "true";
  const all: Animation[] = [];
  const move = (e: HTMLElement, frames: Keyframe[], how: KeyframeAnimationOptions) =>
    all.push(e.animate(frames, { fill: "both", ...how }));
  const put = (text: string, { x, y, h }: Place): HTMLElement => {
    const e = document.createElement("span");
    e.textContent = text;
    e.style.left = `${x}px`;
    e.style.top = `${y}px`;
    e.style.lineHeight = `${h}px`;
    stage.append(e);
    return e;
  };

  // when each change happens, and how far it pushes the words after it on its line
  const step = Math.min(120, SPREAD / changed.length);
  const when = new Map(changed.map((k, i) => [k, 150 + i * step]));
  const push = (k: number) => width(after[k] ?? []) - width(before[k] ?? []);
  const flat = (k: number) => sameLine(first(before, k), first(after, k));
  const earlier = (k: number) =>
    changed.filter((m) => m < k && sameLine(first(before, m), first(before, k)));
  const slide = (e: HTMLElement, by: number, at: number) => {
    if (Math.abs(by) < 0.2) return;
    move(e, [{ transform: `translateX(${-by}px)` }, { transform: "translateX(0)" }], {
      delay: at,
      duration: 420,
      easing: SPRING,
      composite: "add",
    });
  };
  /** A word that nothing on its line pushed moves when the last change before it happens. */
  const lastBefore = (k: number) => when.get(changed.filter((m) => m < k).at(-1) ?? -1) ?? 200;
  // a word that no longer fits leaves its line when the first change pushes it over the edge
  const edge =
    field.offsetLeft + field.clientWidth - Number.parseFloat(getComputedStyle(field).paddingRight);
  const leaves = (k: number): number => {
    const { x, w } = first(before, k);
    let end = x + w;
    for (const m of earlier(k)) {
      end += push(m);
      if (end > edge) return when.get(m) ?? 200;
    }
    return lastBefore(k);
  };
  const left = pieces.map((p, k) => (!flat(k) && p.is.trim() ? k : -1)).filter((k) => k >= 0);
  /** Moves a piece from where it stood to where it stands, a push at a time. */
  const shift = (e: HTMLElement, k: number) => {
    const [was, is] = [first(before, k), first(after, k)];
    let rest = is.x - was.x;
    for (const m of earlier(k)) {
      slide(e, push(m), (when.get(m) ?? 0) + 40);
      rest -= push(m);
    }
    const made = left.find((m) => sameLine(first(after, m), was));
    slide(e, rest, (made === undefined ? lastBefore(k) : leaves(made)) + 40);
  };

  let ends = 0;
  for (const [k, piece] of pieces.entries()) {
    const [was, is] = [first(before, k), first(after, k)];
    if (!inView(was) && !inView(is)) continue;
    if (!piece.changed) {
      if (!piece.is.trim()) continue;
      if (flat(k)) {
        shift(put(piece.is, is), k);
        continue;
      }
      const at = leaves(k);
      move(put(piece.was, was), [{ opacity: 1 }, { opacity: 0 }], { delay: at, duration: 180 });
      move(put(piece.is, is), [{ opacity: 0 }, { opacity: 1 }], { delay: at + 120, duration: 300 });
      continue;
    }
    const n = changed.indexOf(k) + 1;
    const at = when.get(k) ?? 0;
    const lean = (n % 2 ? 1 : -1) * (9 + ((n * 7) % 11));
    for (const { place, text } of before[k] ?? []) {
      if (!text.trim()) continue;
      // it stands where it will be, held back by what has not changed yet
      const holder = put("", flat(k) ? { ...place, x: place.x + is.x - was.x } : place);
      const word = document.createElement("b");
      word.textContent = text;
      word.style.transformOrigin = n % 2 ? "0 100%" : "100% 100%";
      holder.append(word);
      if (flat(k)) shift(holder, k);
      move(
        word,
        [
          { transform: "none", opacity: 1, color: "var(--mx-ink)" },
          {
            transform: `rotate(${lean}deg)`,
            opacity: 1,
            color: "var(--mx-needs)",
            offset: 0.32,
            easing: "cubic-bezier(.5,0,.9,.5)",
          },
          {
            transform: `translateY(${height - place.y + 10}px) rotate(${lean * 2.6}deg)`,
            opacity: 0,
            color: "var(--mx-needs)",
          },
        ],
        { delay: at, duration: 760, easing: "ease-out" },
      );
    }
    for (const { place, text } of after[k] ?? []) {
      if (!text.trim()) continue;
      const lit = { opacity: 1, color: "var(--mx-accent-text)" };
      move(
        put(text, place),
        [
          { transform: "translateY(-30px)", opacity: 0, color: "var(--mx-accent-text)" },
          { transform: "translateY(3px)", ...lit, offset: 0.34 },
          { transform: "translateY(-1px)", ...lit, offset: 0.46 },
          { transform: "none", ...lit, offset: 0.7 },
          { transform: "none", opacity: 1, color: "var(--mx-ink)" },
        ],
        { delay: at + 240, duration: 1000, easing: "ease-out" },
      );
    }
    ends = Math.max(ends, at + 1240);
  }
  if (from !== to)
    move(box, [{ height: `${from}px` }, { height: `${to}px` }], {
      delay: ends / 3,
      duration: 500,
      easing: SPRING,
    });

  box.append(stage);
  let over = () => {};
  const done = new Promise<void>((resolve) => {
    over = resolve;
  });
  const finish = () => {
    clearTimeout(timer);
    for (const a of all) a.cancel();
    stage.remove();
    over();
  };
  const timer = setTimeout(finish, ends + 30);
  return { done, finish };
}
