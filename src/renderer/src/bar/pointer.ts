import { type RefObject, useCallback, useEffect, useRef } from "react";

// THE POINTER OVER THE BAR. A place's menu opens when the pointer rests on it for a moment, moves on
// with it to the next, and goes back when it leaves both. Only a hand's own movement counts: a
// button held — a file being dragged past — opens nothing, and right after a press the place pressed
// stays quiet until the pointer has left it. A menu that was pressed into stays open by itself.

/** The menu open, by its place; `held`: pressed, so the pointer may leave it. */
export type Opened = { id: string; held: boolean } | null;

const REST_MS = 110;
/** From one open menu to the next: sooner, and still long enough to cross a place on the way into a menu. */
const NEXT_MS = 90;
const LEFT_MS = 260;
const UNFOLD_MS = 140;

const isIn = (box: DOMRect, e: PointerEvent) =>
  e.clientX >= box.left &&
  e.clientX <= box.right &&
  e.clientY >= box.top &&
  e.clientY <= box.bottom;

/**
 * What of the bar the pointer is on. While one page gives way to the next the browser names only the
 * document itself, whatever is under the pointer: then it is found by where it stands.
 */
function under(bar: HTMLElement, e: PointerEvent): Element | null {
  const at = e.target instanceof Element ? e.target : null;
  if (at && at !== document.documentElement) return bar.contains(at) ? at : null;
  const pieces = bar.querySelectorAll("[data-segment], [data-unfolds], .shell-pour:not([inert])");
  const piece = [...pieces].find((p) => isIn(p.getBoundingClientRect(), e));
  return piece ?? (isIn(bar.getBoundingClientRect(), e) ? bar : null);
}

export function useOverBar(
  bar: RefObject<HTMLElement | null>,
  now: {
    opened: Opened;
    onOpened: (opened: Opened) => void;
    /** Folded by the person, and whether it is open for now all the same. */
    folded: boolean;
    peeks: boolean;
    onPeeks: (peeks: boolean) => void;
  },
): { quiet: (element: Element | null) => void } {
  const latest = useRef(now);
  latest.current = now;
  const pressed = useRef<Element | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let waitsFor: string | null = null;
    const calm = () => {
      clearTimeout(timer);
      waitsFor = null;
    };
    /** What waits already goes on waiting: moving about on one place does not put it off. */
    const soon = (what: string, ms: number, run: () => void) => {
      if (waitsFor === what) return;
      clearTimeout(timer);
      waitsFor = what;
      timer = setTimeout(() => {
        waitsFor = null;
        run();
      }, ms);
    };
    const fold = () => soon("fold", LEFT_MS, () => latest.current.onPeeks(false));
    const away = () => {
      const { opened, onOpened, folded, peeks } = latest.current;
      if (opened?.held) return calm();
      if (opened)
        soon("close", LEFT_MS, () => {
          if (latest.current.opened?.held) return;
          onOpened(null);
          if (folded) fold();
        });
      else if (folded && peeks) fold();
      else calm();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      if (pressed.current) {
        if (isIn(pressed.current.getBoundingClientRect(), e)) return calm();
        pressed.current = null;
      }
      const over = bar.current && under(bar.current, e);
      if (!over) return away();
      const { opened, onOpened, folded, peeks, onPeeks } = latest.current;
      if (folded && !peeks) {
        if (over.closest("[data-unfolds]")) soon("unfold", UNFOLD_MS, () => onPeeks(true));
        else calm();
        return;
      }
      if (opened?.held || over.closest(".shell-pour")) return calm();
      const id = over.closest<HTMLElement>("[data-segment]")?.dataset.segment;
      // the bar's own ground between two places: as good as on them
      if (!id) return opened ? away() : calm();
      if (opened?.id === id) return calm();
      soon(id, opened ? NEXT_MS : REST_MS, () => {
        // pressed meanwhile: it was meant as a press
        if (!pressed.current && !latest.current.opened?.held) onOpened({ id, held: false });
      });
    };
    const root = document.documentElement;
    window.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", away);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", away);
    };
  }, [bar]);

  return {
    quiet: useCallback((element) => {
      pressed.current = element;
    }, []),
  };
}
