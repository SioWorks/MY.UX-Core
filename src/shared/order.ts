// THE ORDER A PERSON GIVES A FOLDER: the names in it, one after another, files and folders mixed as
// they like. Kept in the home's `my.ux.json` by the folder's path, so it travels with the home; no
// file is touched or named anew. A folder without one stands folders first, A to Z. Pure: the engine
// keeps the orders by this, the window shows them by it.

/** By the folder's home-relative path: the names in it, in order. */
export type Orders = Record<string, string[]>;

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/"));
const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const at = (path: string, top: string) => path === top || path.startsWith(`${top}/`);

/** In the paths' order, so git shows what changed. */
const kept = (orders: Orders): Orders =>
  Object.fromEntries(
    Object.entries(orders)
      .filter(([, names]) => names.length)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

/** The orders as written in `my.ux.json`; what is no list of names is left out, and so is a folder without any. */
export function ordersIn(value: unknown): Orders {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return kept(
    Object.fromEntries(
      Object.entries(value).map(([folder, names]): [string, string[]] => [folder, namesIn(names)]),
    ),
  );
}

/** A list's names, each once. */
export const namesIn = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((n): n is string => typeof n === "string" && n !== ""))]
    : [];

/** With this folder in this order; without any, it stands A to Z again. */
export function withOrder(value: unknown, folder: string, names: readonly string[] | null): Orders {
  return kept({ ...ordersIn(value), [folder]: namesIn(names) });
}

/** Without this file, or this folder and the orders in it. */
export function withoutOrdered(value: unknown, path: string): Orders {
  const rest = Object.entries(ordersIn(value)).filter(([folder]) => !at(folder, path));
  const orders = Object.fromEntries(rest);
  const beside = orders[parentOf(path)];
  if (beside) orders[parentOf(path)] = beside.filter((n) => n !== baseOf(path));
  return kept(orders);
}

/** After a move or a new name: a new name stands where the old one stood; in another folder it is new, and has no place yet. A folder takes the orders in it along. */
export function movedOrder(value: unknown, from: string, to: string): Orders {
  const all = ordersIn(value);
  if (from === to) return all;
  const moved = Object.entries(all)
    .filter(([folder]) => at(folder, from))
    .map(([folder, names]): [string, string[]] => [to + folder.slice(from.length), names]);
  const [old, now] = [baseOf(from), baseOf(to)];
  const inPlace = parentOf(from) === parentOf(to);
  const was = all[parentOf(from)];
  // what something long gone left behind under the new name is no place of this one
  const rest = withoutOrdered(withoutOrdered(all, to), from);
  if (inPlace && was?.includes(old))
    rest[parentOf(to)] = was.filter((n) => n !== now).map((n) => (n === old ? now : n));
  return kept({ ...rest, ...Object.fromEntries(moved) });
}

/** Every path that was given a place. */
export const orderedPaths = (orders: Orders): string[] =>
  Object.entries(orders).flatMap(([folder, names]) => names.map((name) => `${folder}/${name}`));

/** Sorts what is in a folder: what has a place stands at it; what has none — it came later — after it, as `otherwise` has it. */
export function inOrder<T extends { path: string }>(
  entries: readonly T[],
  names: readonly string[] | undefined,
  otherwise: (a: T, b: T) => number,
): T[] {
  const place = new Map(names?.map((name, i) => [name, i]));
  const of = (e: T) => place.get(baseOf(e.path)) ?? Number.POSITIVE_INFINITY;
  return [...entries].sort((a, b) => {
    const [x, y] = [of(a), of(b)];
    return x === y ? otherwise(a, b) : x - y;
  });
}
