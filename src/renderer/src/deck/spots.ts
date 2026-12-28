// WHERE A PIECE HELD OVER THE DECK BELONGS, among the pieces as they lie: before the one it is over,
// or after it. Pure: `useHand.ts` asks it as the hand moves, the checks measure it.

/** Where a piece lies on the deck, by its key. */
export type Spot = { key: string; x: number; y: number; w: number; h: number };
/** The place found: how many pieces stand before it; and over what the hand is, so that one place is asked for once. */
export type Place = { at: number; over: string };

/** The room between two pieces belongs to neither. */
const BETWEEN = 12;
const isIn = (x: number, y: number, s: Spot, more = 0) =>
  x >= s.x - more && x <= s.x + s.w + more && y >= s.y - more && y <= s.y + s.h + more;

/** `others`: the pieces but the one held, in their order; `own`: where it would lie now, if it has a place. Null: it stays where it is. */
export function placeAt(
  x: number,
  y: number,
  others: readonly Spot[],
  own: Spot | null,
): Place | null {
  if (own && isIn(x, y, own)) return null;
  const i = others.findIndex((s) => isIn(x, y, s));
  const over = others[i];
  if (over) {
    const after = x > over.x + over.w / 2;
    return { at: i + (after ? 1 : 0), over: `${over.key}${after ? ">" : "<"}` };
  }
  if ([...others, ...(own ? [own] : [])].some((s) => isIn(x, y, s, BETWEEN))) return null;
  // on the free ground: behind them all
  return { at: others.length, over: "" };
}

/** A list with this one in this place among the others. */
export function putAt<T>(others: readonly T[], one: T, at: number): T[] {
  return [...others.slice(0, at), one, ...others.slice(at)];
}
