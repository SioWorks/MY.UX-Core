import { useSyncExternalStore } from "react";

// ONE LOOK, SHARED by all that show it: a tab's count, its menu, every piece on the deck. However
// many of them there are, the disk is read once, and GitHub is asked once.

export type SharedLook<T> = { get(): T | null; subscribe(tell: () => void): () => void };

/**
 * Taken when the first of them asks and again when `follow` says so, one after the other: asked for
 * while one is still being taken, one more is taken after it, however often it was asked for. Broken off
 * for each other, looks that take longer than it is until the next would never end. The last known stays
 * for the next that asks. `soFar`: what is known already, while the rest is still on its way.
 */
export function shareLook<T>(
  look: (soFar: (value: T) => void) => Promise<T | null>,
  follow: (again: () => void, soFar: (value: T) => void) => () => void,
): SharedLook<T> {
  let value: T | null = null;
  let stop: (() => void) | undefined;
  let looking = false;
  let once = false;
  const heard = new Set<() => void>();
  const take = (next: T | null) => {
    if (next === null || next === value) return;
    value = next;
    for (const tell of heard) tell();
  };
  const again = async () => {
    once = true;
    if (looking) return;
    looking = true;
    try {
      while (once && heard.size) {
        once = false;
        take(await look(take));
      }
    } finally {
      looking = false;
    }
  };
  return {
    get: () => value,
    subscribe(tell) {
      heard.add(tell);
      if (heard.size === 1) {
        void again();
        stop = follow(() => void again(), take);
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
