import { useCallback, useRef } from "react";

/**
 * Of several answers on their way only the one asked for last counts: a computer with much to do
 * may give the first one last, and it would write what was over what is. An answer overtaken by a
 * newer question is null.
 */
export function useNewest() {
  const asked = useRef(0);
  return useCallback(async <T>(ask: () => Promise<T>): Promise<T | null> => {
    const mine = ++asked.current;
    const said = await ask();
    return mine === asked.current ? said : null;
  }, []);
}
