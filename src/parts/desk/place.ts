import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from "react";

// WHERE THE DESK WAS LEFT, on this computer: which folders are open in each brain, the brain looked
// at, the note that was open, and how far each brain's list was scrolled. Another tab opened, the
// window loaded anew, MY.UX closed: all of it stands as it was. How this computer shows things, not
// knowledge.

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

function readKept<T>(key: string, otherwise: T, ok: (value: unknown) => boolean): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return ok(value) ? (value as T) : otherwise;
  } catch {
    return otherwise;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // no room for it on this computer: it stands as long as MY.UX is open
  }
}

/** The keys looked at already, since MY.UX opened. */
const underKey = new Set<string>();
/**
 * What was kept under a home's name goes under the home's key, once: two homes of one name each keep
 * their own. Gives the key it is kept under from now on.
 */
export function keptUnder(name: string, key: string): string {
  if (underKey.has(key)) return key;
  underKey.add(key);
  try {
    const had = localStorage.getItem(name);
    if (had !== null && name !== key) {
      localStorage.removeItem(name);
      if (localStorage.getItem(key) === null) localStorage.setItem(key, had);
    }
  } catch {
    // no room for it on this computer: it begins anew
  }
  return key;
}

const opened = new Map<string, ReadonlySet<string>>();
const hearing = new Set<() => void>();

/** Where a brain's open folders are kept. */
export const foldersKeyOf = (home: { name: string; key: string }, brain: string): string => {
  const at = (of: string) => `myux.desk.folders:${of}:${brain}`;
  return keptUnder(at(home.name), at(home.key));
};

/** The folders open in a brain, by the key they are kept under. */
export function foldersOpen(key: string): ReadonlySet<string> {
  const known = opened.get(key);
  if (known) return known;
  const isList = (v: unknown) => Array.isArray(v) && v.every((p) => typeof p === "string");
  const kept = new Set(readKept<string[]>(key, [], isList));
  opened.set(key, kept);
  return kept;
}

export function openFolders(key: string, next: ReadonlySet<string>): void {
  opened.set(key, next);
  write(key, [...next]);
  for (const hear of hearing) hear();
}

/** Nothing is remembered of a brain that is gone. */
export function forgetFolders(key: string): void {
  opened.delete(key);
  localStorage.removeItem(key);
}

export function useFoldersOpen(key: string): ReadonlySet<string> {
  return useSyncExternalStore(
    useCallback((hear) => {
      hearing.add(hear);
      return () => void hearing.delete(hear);
    }, []),
    () => foldersOpen(key),
  );
}

/** Opens the folders over a note, `top` the brain's own. */
export function reveal(key: string, top: string, path: string): void {
  if (!path.startsWith(`${top}/`)) return;
  const next = new Set(foldersOpen(key));
  const before = next.size;
  for (let p = parentOf(path); p.length > top.length; p = parentOf(p)) next.add(p);
  if (next.size !== before) openFolders(key, next);
}

/** The brain and the note, and how far each brain's list was scrolled. */
export type Place = { brain: string | null; note: string | null; scrolled: Record<string, number> };

const placeKey = (home: string) => `myux.desk.place:${home}`;
const isPlace = (value: unknown): boolean => {
  const p = value as Partial<Place> | null;
  const isName = (v: unknown) => v === null || typeof v === "string";
  return (
    typeof p === "object" &&
    p !== null &&
    isName(p.brain) &&
    isName(p.note) &&
    typeof p.scrolled === "object" &&
    p.scrolled !== null
  );
};
const NOWHERE: Place = { brain: null, note: null, scrolled: {} };

/** Where the Desk was left in this home; `home` is its key, so another home of the same name keeps its own. */
export const placeIn = (home: string): Place => readKept(placeKey(home), NOWHERE, isPlace);
export const keepPlace = (home: string, change: Partial<Place>): void =>
  write(placeKey(home), { ...placeIn(home), ...change });

/** How long the scrolling rests before it is kept; how long a list, still filling, is held where it was. */
const REST = 200;
const SETTLES = 1200;

/** Keeps how far a brain's list is scrolled, and puts it there again when the brain is shown; `ready` once it holds the brain's files. The person's own hand ends the holding at once. */
export function useScrolled(home: string, brain: string | null, ready: boolean) {
  const box = useRef<HTMLDivElement>(null);
  // before the next brain's list is laid out: an empty one would be read as scrolled to its top
  useLayoutEffect(() => {
    const list = box.current;
    if (!list || !brain || !ready) return;
    const wanted = placeIn(home).scrolled[brain] ?? 0;
    let holding = true;
    let at = wanted;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const put = () => {
      if (holding && list.scrollTop !== wanted) list.scrollTop = wanted;
    };
    const letGo = () => {
      holding = false;
    };
    const keep = () => {
      if (holding) return;
      at = list.scrollTop;
      clearTimeout(timer);
      timer = setTimeout(save, REST);
    };
    const save = () => {
      timer = undefined;
      const { scrolled } = placeIn(home);
      keepPlace(home, { scrolled: { ...scrolled, [brain]: Math.round(at) } });
    };
    put();
    // what stands above the tree comes a moment later, and moves it
    const grows = new ResizeObserver(put);
    for (const child of list.children) grows.observe(child);
    const more = new MutationObserver(() => {
      for (const child of list.children) grows.observe(child);
      put();
    });
    more.observe(list, { childList: true });
    const settled = setTimeout(letGo, SETTLES);
    const hands = ["wheel", "pointerdown", "keydown", "touchstart"] as const;
    for (const hand of hands) list.addEventListener(hand, letGo, { passive: true });
    list.addEventListener("scroll", keep, { passive: true });
    return () => {
      if (timer) {
        clearTimeout(timer);
        save();
      }
      clearTimeout(settled);
      grows.disconnect();
      more.disconnect();
      for (const hand of hands) list.removeEventListener(hand, letGo);
      list.removeEventListener("scroll", keep);
    };
  }, [home, brain, ready]);
  return box;
}
