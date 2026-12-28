import { useSyncExternalStore } from "react";

// ONE LOOK, SHARED by all that show it: a tab's count, its menu, every piece on the deck. However
// many of them there are, the disk is read once, and GitHub is asked once.

export type SharedLook<T> = { get(): T | null; subscribe(tell: () => void): () => void };

/**
 * Taken when the first of them asks and again when `follow` says so; the last known stays for the
 * next that asks. `soFar`: what is known already, while the rest is still on its way.
 */
export function shareLook<T>(
  look: (soFar: (value: T) => void) => Promise<T | null>,
  follow: (again: () => void) => () => void,
): SharedLook<T> {
  let value: T | null = null;
  let stop: (() => void) | undefined;
  /** Looks asked for: an earlier one that ends after a later one is let go. */
  let asked = 0;
  const heard = new Set<() => void>();
  const again = async () => {
    const mine = ++asked;
    const take = (next: T | null) => {
      if (next === null || mine !== asked) return;
      value = next;
      for (const tell of heard) tell();
    };
    take(await look(take));
  };
  return {
    get: () => value,
    subscribe(tell) {
      heard.add(tell);
      if (heard.size === 1) {
        void again();
        stop = follow(() => void again());
      }
      return () => {
        heard.delete(tell);
        if (!heard.size) stop?.();
      };
    },
  };
}

const never = () => () => undefined;
export function useShared<T>(shared: SharedLook<T> | null): T | null {
  return useSyncExternalStore(shared?.subscribe ?? never, () => shared?.get() ?? null);
}
