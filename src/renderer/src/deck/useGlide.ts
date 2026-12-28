import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";

// EVERY PIECE GOES TO ITS NEW PLACE from where it is seen now: measured right before a change, and
// again once it is drawn. A piece that is new comes up in its place. With motion reduced, each is
// simply there.

const MS = 440;
const EASE = "cubic-bezier(0.2, 0.9, 0.2, 1)";
const GLIDE = "glide";

export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useGlide(ground: RefObject<HTMLElement | null>): {
  /** Said right before the pieces change; `from`: where one of them comes from instead. */
  before: (from?: ReadonlyMap<string, DOMRect>) => void;
} {
  const was = useRef<Map<string, DOMRect> | null>(null);
  const pieces = useCallback(
    () => [...(ground.current?.querySelectorAll<HTMLElement>(":scope > [data-piece]") ?? [])],
    [ground],
  );

  // after whatever render follows
  useLayoutEffect(() => {
    const from = was.current;
    was.current = null;
    if (!from || isStill()) return;
    for (const piece of pieces()) {
      for (const a of piece.getAnimations()) if (a.id === GLIDE) a.cancel();
      const now = piece.getBoundingClientRect();
      const then = from.get(piece.dataset.piece ?? "");
      const frames: Keyframe[] = then
        ? [
            {
              transformOrigin: "0 0",
              transform: `translate(${then.x - now.x}px, ${then.y - now.y}px) scale(${then.width / now.width}, ${then.height / now.height})`,
            },
            { transformOrigin: "0 0", transform: "none" },
          ]
        : [
            { opacity: 0, transform: "scale(0.86)" },
            { opacity: 1, transform: "none" },
          ];
      const still =
        then &&
        Math.abs(then.x - now.x) +
          Math.abs(then.y - now.y) +
          Math.abs(then.width - now.width) +
          Math.abs(then.height - now.height) <
          1;
      if (!still) piece.animate(frames, { duration: MS, easing: EASE, id: GLIDE });
    }
  });

  return {
    before: useCallback(
      (from) => {
        was.current = new Map([
          ...pieces().map((p) => [p.dataset.piece ?? "", p.getBoundingClientRect()] as const),
          ...(from ?? []),
        ]);
      },
      [pieces],
    ),
  };
}
