import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { DIP, FRAME, outline, Spring, standAt } from "./outline";

// THE POUR, moved: the frame, and what comes down out of it — the dip under the place you are in,
// or the menu of the one the pointer is on — drawn as one outline that glides on springs. It is
// drawn anew only while something moves. With reduced motion it is simply there.

/** Room kept under an open menu. */
const BELOW = 22;

const placeIn = (element: HTMLElement, bar: HTMLElement) => {
  let x = 0;
  let at: HTMLElement | null = element;
  while (at && at !== bar) {
    x += at.offsetLeft;
    at = at.offsetParent as HTMLElement | null;
  }
  return { x, w: element.offsetWidth };
};

export function usePour(
  bar: RefObject<HTMLElement | null>,
  now: {
    /** The place whose menu is open. */
    open: string | null;
    /** The place you are in. */
    current: string | null;
    /** Folded, the frame ends after the name. */
    folded: boolean;
    /** Said once an open menu is gone from sight. */
    onGone: () => void;
  },
): void {
  const latest = useRef(now);
  latest.current = now;
  const springs = useRef({
    x: new Spring(0, 170, 21),
    w: new Spring(DIP.w, 170, 21),
    h: new Spring(0, 190, 24),
    end: new Spring(0, 95, 18),
  });
  const frame = useRef(0);
  const before = useRef(0);
  const wide = useRef(0);

  const draw = useCallback(() => {
    const top = bar.current;
    if (!top) return;
    const { x, w, h, end } = springs.current;
    const { body, light } = outline(end.at, { x: x.at, w: w.at, h: Math.max(0, h.at) });
    top.querySelector(".shell-ground .fill")?.setAttribute("d", body);
    top.querySelector(".shell-ground .edge")?.setAttribute("d", body);
    top.querySelector(".shell-ground .light")?.setAttribute("d", light);
    const row = top.querySelector<HTMLElement>(".shell-row");
    const ends = top.querySelector<HTMLElement>(".shell-ends");
    const gone = wide.current - end.at;
    const whole = Math.abs(gone) < 0.5;
    if (row) row.style.clipPath = whole ? "" : `inset(-40px ${gone + 8}px -40px -90px)`;
    if (ends) {
      ends.style.transform = whole ? "" : `translateX(${-gone}px)`;
      ends.style.opacity = whole ? "" : String(Math.max(0, 1 - gone / 150));
    }
    const pour = top.querySelector<HTMLElement>(".shell-pour");
    if (pour) {
      pour.style.transform = `translateX(${x.at}px)`;
      const right = Math.max(0, pour.offsetWidth - w.at);
      const below = Math.max(0, pour.offsetHeight - h.at);
      pour.style.clipPath = `inset(0 ${right}px ${below}px 0 round 0 0 26px 26px)`;
    }
  }, [bar]);

  const run = useCallback(() => {
    if (frame.current) return;
    before.current = performance.now();
    if (bar.current) bar.current.dataset.moving = "";
    const step = (at: number) => {
      const seconds = Math.min(0.04, Math.max(0, (at - before.current) / 1000));
      before.current = at;
      let moves = false;
      for (const spring of Object.values(springs.current)) moves = spring.step(seconds) || moves;
      draw();
      if (moves) {
        frame.current = requestAnimationFrame(step);
        return;
      }
      frame.current = 0;
      if (bar.current) delete bar.current.dataset.moving;
      if (!latest.current.open) latest.current.onGone();
    };
    frame.current = requestAnimationFrame(step);
  }, [bar, draw]);

  /** Where everything is wanted now; `at once`, it is there without a move. */
  const aim = useCallback(
    (atOnce = false) => {
      const top = bar.current;
      if (!top) return;
      const { x, w, h, end } = springs.current;
      const { open, current, folded } = latest.current;
      wide.current = top.clientWidth;
      const name = top.querySelector<HTMLElement>(".shell-name");
      end.to =
        folded && name
          ? placeIn(name, top).x + name.offsetWidth + FRAME.round / 2
          : top.clientWidth;
      const find = (id: string | null) =>
        id === null
          ? null
          : top.querySelector<HTMLElement>(`[data-segment="${id}"], [data-place="${id}"]`);
      const opened = find(open);
      const pour = top.querySelector<HTMLElement>(".shell-pour");
      if (opened && pour) {
        const from = placeIn(opened, top);
        const stands = standAt(from.x + from.w / 2, Number(pour.dataset.wide), top.clientWidth);
        pour.style.width = `${stands.w}px`;
        pour.style.maxHeight = `${innerHeight - top.getBoundingClientRect().top - FRAME.high - BELOW}px`;
        x.to = stands.x;
        w.to = stands.w;
        h.to = pour.offsetHeight;
      } else {
        const here = find(current);
        const from = here && placeIn(here, top);
        x.to = from ? from.x + from.w / 2 - DIP.w / 2 : x.to;
        w.to = DIP.w;
        h.to = from && !folded ? DIP.h : 0;
      }
      if (atOnce || matchMedia("(prefers-reduced-motion: reduce)").matches)
        for (const spring of Object.values(springs.current)) spring.rest();
      if (atOnce) draw();
      run();
    },
    [bar, draw, run],
  );

  // whatever changes in size — the window, a name, a count, a menu's own content — is aimed for anew
  useLayoutEffect(() => {
    const top = bar.current;
    if (!top) return;
    makeRoom(top);
    aim(true);
    let was = top.clientWidth;
    const watch = new ResizeObserver(() => {
      const resized = top.clientWidth !== was;
      was = top.clientWidth;
      makeRoom(top);
      aim(resized);
    });
    const look = () => {
      watch.disconnect();
      const pieces = top.querySelectorAll(".shell-name, .shell-bar, .shell-ends, .shell-pour");
      for (const piece of [top, ...pieces]) watch.observe(piece);
    };
    look();
    const pieces = new MutationObserver(look);
    pieces.observe(top, { childList: true });
    return () => {
      watch.disconnect();
      pieces.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [bar, aim]);

  const { open, current, folded } = now;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another menu, another place, folded or not: aimed for anew
  useLayoutEffect(() => aim(), [open, current, folded, aim]);
}

/**
 * What gives way where there is less room, one after another: the names of the API and the look, the
 * home's, the time, the places' but the one you are in, then all of them; and MY.UX's own at last, for
 * its menu is under it.
 */
const GIVE_WAY = ["signs", "home", "time", "places", "all", "name"];

/** Takes out as little as the room asks for; whatever stands in the bar, and however many places there are. */
function makeRoom(top: HTMLElement): void {
  const row = top.querySelector<HTMLElement>(".shell-row");
  if (!row) return;
  const pieces = [...row.children] as HTMLElement[];
  for (let step = 0; step <= GIVE_WAY.length; step++) {
    const gone = GIVE_WAY.slice(0, step).join(" ");
    if (top.dataset.gone !== gone) top.dataset.gone = gone;
    const style = getComputedStyle(row);
    const [gap, left, right] = [style.columnGap, style.paddingLeft, style.paddingRight].map(
      Number.parseFloat,
    ) as [number, number, number];
    const needs = pieces.reduce((sum, piece) => sum + piece.offsetWidth, left + right);
    if (needs + gap * (pieces.length - 1) <= top.clientWidth) break;
  }
}
