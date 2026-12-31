import { useCallback, useRef } from "react";

/**
 * One function for every drawing of a page, which does what the newest one does: a list that is
 * handed it is not drawn again at every letter typed beside it.
 */
export function useSteady<A extends unknown[], R>(does: (...given: A) => R): (...given: A) => R {
  const now = useRef(does);
  now.current = does;
  return useCallback((...given: A) => now.current(...given), []);
}
