import {
  type PointerEvent as Press,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { keyOf, type Standing } from "../../../shared/deck";
import { placeAt, putAt, type Spot } from "./spots";
import { isStill } from "./useGlide";

// A PIECE IN THE HAND: taken from the deck or out of the tray, it follows the pointer and leans the
// way it goes; the others make way for it, and near an edge the deck scrolls. Let go over the deck it
// has its place, over the tray it is off. Esc puts everything back.

/** Moved less than this, it was a press. */
const PRESS = 5;
/** How often a new place is tried at most, in milliseconds. */
const TRY_MS = 130;
/** This near the deck's edge it scrolls, this fast at most, in points a frame. */
const EDGE = 70;
const FAST = 16;

type Held = {
  piece: Standing;
  /** What is seen in the hand: a copy, on top of everything. */
  copy: HTMLElement;
  /** Where in the piece it is held. */
  in: { x: number; y: number };
  pointer: { x: number; y: number };
  /** Where the copy is: it comes after. */
  at: { x: number; y: number; scale: number; lean: number };
  /** Over what a place was asked for last, and when; `late`: it was too soon for the next one, which is still to be tried. */
  asked: { over: string; when: number; late?: boolean };
  frame: number;
};

export function useHand({
  ground,
  standing,
  onTry,
  onPut,
}: {
  ground: RefObject<HTMLElement | null>;
  standing: readonly Standing[];
  /** Shows the pieces so; null, as before. */
  onTry: (next: Standing[] | null) => void;
  /** Let go: they stand so now. `from`: where the hand let go of it. */
  onPut: (next: Standing[], from: ReadonlyMap<string, DOMRect>) => void;
}): {
  /** The piece in the hand, by its key. */
  held: string | null;
  /** Takes the piece under this press; `from`, itself as it is drawn there. */
  take: (e: Press<HTMLElement>, piece: Standing, from: HTMLElement) => void;
} {
  const now = useRef({ standing, onTry, onPut });
  now.current = { standing, onTry, onPut };
  const letGo = useRef<(() => void) | null>(null);
  const [inHand, setInHand] = useState<string | null>(null);
  useEffect(() => () => letGo.current?.(), []);

  const take = useCallback(
    (e: Press<HTMLElement>, piece: Standing, from: HTMLElement) => {
      if (e.button !== 0 || letGo.current) return;
      const key = keyOf(piece);
      const began = { x: e.clientX, y: e.clientY };
      let held: Held | null = null;
      /** The pieces as they were tried last. `now` has them only once they are drawn, and a quick hand lets go before that. */
      let tried: Standing[] = [];
      const tryOut = (next: Standing[]) => {
        tried = next;
        now.current.onTry(next);
      };

      const tray = () => document.querySelector(".shell-pour:not([inert])");
      const overTray = ({ y }: { x: number; y: number }) =>
        y < (tray()?.getBoundingClientRect().bottom ?? 0) + 6;
      const page = () => ground.current?.closest<HTMLElement>(".shell-page") ?? null;

      /** Where the pieces lie, whatever still glides: by the layout, not by what is seen. */
      const spots = (): Spot[] => {
        const top = ground.current;
        if (!top) return [];
        const { x, y } = top.getBoundingClientRect();
        return [...top.querySelectorAll<HTMLElement>(":scope > [data-piece]")].map((p) => ({
          key: p.dataset.piece ?? "",
          x: x + p.offsetLeft - top.offsetLeft,
          y: y + p.offsetTop - top.offsetTop,
          w: p.offsetWidth,
          h: p.offsetHeight,
        }));
      };

      const hold = (x: number, y: number) => {
        const box = from.getBoundingClientRect();
        const copy = document.createElement("div");
        copy.className = "shell-held";
        copy.setAttribute("aria-hidden", "true");
        copy.inert = true;
        copy.append(from.cloneNode(true));
        // out of the tray it is small, and grows in the hand
        const scale = box.width / from.offsetWidth;
        copy.style.width = `${from.offsetWidth}px`;
        copy.style.height = `${from.offsetHeight}px`;
        document.body.append(copy);
        document.documentElement.dataset.holding = "";
        setInHand(key);
        const inside = { x: (began.x - box.x) / scale, y: (began.y - box.y) / scale };
        copy.style.transformOrigin = `${inside.x}px ${inside.y}px`;
        held = {
          piece,
          copy,
          in: inside,
          pointer: { x, y },
          at: { x: began.x, y: began.y, scale, lean: 0 },
          asked: { over: "?", when: 0 },
          frame: requestAnimationFrame(step),
        };
        tryOut([...now.current.standing]);
      };

      const step = () => {
        if (!held) return;
        const { copy, pointer, at } = held;
        const still = isStill();
        const goes = still ? 1 : 0.36;
        const away = pointer.x - at.x;
        at.x += away * goes;
        at.y += (pointer.y - at.y) * goes;
        at.lean += (Math.max(-5, Math.min(5, away * 0.09)) - at.lean) * 0.2;
        at.scale += ((overTray(pointer) ? 0.5 : 0.97) - at.scale) * (still ? 1 : 0.2);
        copy.style.transform = `translate(${at.x - held.in.x}px, ${at.y - held.in.y}px) scale(${at.scale}) rotate(${still ? 0 : at.lean}deg)`;
        const deck = page();
        if (deck && !overTray(pointer)) {
          const top = tray()?.getBoundingClientRect().bottom ?? deck.getBoundingClientRect().top;
          const near = (far: number) => Math.max(0, Math.min(1, 1 - far / EDGE)) * FAST;
          const by = near(deck.getBoundingClientRect().bottom - pointer.y) - near(pointer.y - top);
          if (by) deck.scrollTop += by;
          // the hand may be still by now: what it went over last, and what scrolls under it, has its place too
          if (by || held.asked.late) place();
        }
        held.frame = requestAnimationFrame(step);
      };

      const place = () => {
        if (!held) return;
        const { pointer, asked } = held;
        const others = tried.filter((p) => keyOf(p) !== key);
        const isThere = others.length < tried.length;
        if (overTray(pointer)) {
          asked.over = "tray";
          if (isThere) tryOut(others);
          return;
        }
        asked.late = performance.now() - asked.when < TRY_MS;
        if (asked.late) return;
        const lie = spots();
        const found = placeAt(
          pointer.x,
          pointer.y,
          lie.filter((s) => s.key !== key),
          lie.find((s) => s.key === key) ?? null,
        );
        // the same place asked for twice: the piece there has only moved under the hand
        if (!found || found.over === asked.over) return;
        held.asked = { over: found.over, when: performance.now() };
        const next = putAt(others, piece, found.at);
        if (next.map(keyOf).join() !== tried.map(keyOf).join()) tryOut(next);
      };

      const move = (m: globalThis.PointerEvent) => {
        if (!held && Math.hypot(m.clientX - began.x, m.clientY - began.y) > PRESS)
          hold(m.clientX, m.clientY);
        if (!held) return;
        held.pointer = { x: m.clientX, y: m.clientY };
        place();
      };
      const end = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", back);
        window.removeEventListener("keydown", esc, true);
        letGo.current = null;
        if (!held) return null;
        const { copy, frame } = held;
        held = null;
        cancelAnimationFrame(frame);
        const box = copy.getBoundingClientRect();
        copy.remove();
        delete document.documentElement.dataset.holding;
        setInHand(null);
        return box;
      };
      const up = () => {
        if (held) held.asked.when = 0;
        place();
        const box = end();
        // it was carried, and not pressed: whatever lies under it now hears no click
        if (box) {
          const hush = (c: MouseEvent) => c.stopPropagation();
          window.addEventListener("click", hush, { capture: true, once: true });
          setTimeout(() => window.removeEventListener("click", hush, true));
        }
        if (box) now.current.onPut(tried, new Map([[key, box]]));
      };
      const back = () => {
        if (end()) now.current.onTry(null);
      };
      const esc = (k: KeyboardEvent) => {
        if (k.key !== "Escape" || !held) return;
        k.stopPropagation();
        k.preventDefault();
        back();
      };
      letGo.current = back;
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", back);
      window.addEventListener("keydown", esc, true);
    },
    [ground],
  );
  return { held: inHand, take };
}
