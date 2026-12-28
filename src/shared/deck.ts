// THE DECK'S PIECES, as the person put them: which part's, what of it, how large, one after another.
// Kept in the home's `my.ux.json`, so they travel with the home. A part that is on and not named
// there — a module just added — stands at the end; one that was taken off is named as such, and
// waits in the tray. Pure: the engine keeps them by this, the window shows them by it.

/** Small is one field of the deck, medium two side by side, large two by two. */
export type TileSize = "s" | "m" | "l";
export const SIZES: readonly { id: TileSize; name: string }[] = [
  { id: "s", name: "Small" },
  { id: "m", name: "Medium" },
  { id: "l", name: "Large" },
];
export const isSize = (value: unknown): value is TileSize => SIZES.some(({ id }) => id === value);

/** One piece: the part it is of; what of it, in the part's own word — a brain; its size, where one was chosen; `off`: taken off. */
export type DeckPiece = { part: string; of?: string; size?: TileSize; off?: true };

/** What tells one piece from every other. */
export const keyOf = ({ part, of }: { part: string; of?: string }) =>
  of === undefined ? part : `${part}/${of}`;

/** The pieces as written in `my.ux.json`; what is none is left out, and so is a second one of the same. */
export function deckIn(value: unknown): DeckPiece[] {
  const out = new Map<string, DeckPiece>();
  for (const one of Array.isArray(value) ? value : []) {
    const said = (typeof one === "object" && one !== null ? one : {}) as Record<string, unknown>;
    if (typeof said.part !== "string" || !said.part) continue;
    const piece: DeckPiece = { part: said.part };
    if (typeof said.of === "string" && said.of) piece.of = said.of;
    if (isSize(said.size)) piece.size = said.size;
    if (said.off === true) piece.off = true;
    if (!out.has(keyOf(piece))) out.set(keyOf(piece), piece);
  }
  return [...out.values()];
}

/** A piece a part offers for the deck: the whole of it, or one thing in it; the sizes it is made for, the first how it comes. */
export type Offered = { part: string; of?: string; name: string; sizes: readonly TileSize[] };
/** What a part that is on offers; `all`: whether that is everything, or the part has not looked yet. */
export type Offers = { pieces: readonly Offered[]; all: boolean }[];

/** A piece as it stands: one offered, in the size chosen for it — none, where it is made for none. */
export type Standing = Offered & { size?: TileSize };

const sized = (offer: Offered, size: TileSize | undefined): Standing =>
  size && offer.sizes.includes(size) ? { ...offer, size } : { ...offer, size: offer.sizes[0] };

/** The pieces on the deck, in order: those named, where they are still offered, then every part's own that nobody named. */
export function standingOn(deck: readonly DeckPiece[], offers: Offers): Standing[] {
  const by = new Map(offers.flatMap(({ pieces }) => pieces.map((o) => [keyOf(o), o] as const)));
  const named = deck.flatMap((p): Standing[] => {
    if (p.off) return [];
    const offer = by.get(keyOf(p));
    if (offer) return [sized(offer, p.size)];
    // the part has not looked yet what it has: the piece stands where it stood
    const whole = by.get(p.part);
    const waits = offers.some((o) => !o.all && o.pieces.some((q) => q.part === p.part));
    return p.of !== undefined && whole && waits
      ? [sized({ ...whole, of: p.of, name: p.of }, p.size)]
      : [];
  });
  const known = new Set(deck.map(keyOf));
  const others = [...by.values()].filter((o) => o.of === undefined && !known.has(keyOf(o)));
  return [...named, ...others.map((o) => sized(o, undefined))];
}

/** The pieces that wait in the tray: all that is offered and not on the deck, each in its smallest size. */
export function waiting(standing: readonly Standing[], offers: Offers): Standing[] {
  const there = new Set(standing.map(keyOf));
  return offers
    .flatMap(({ pieces }) => pieces)
    .filter((o) => !there.has(keyOf(o)))
    .map((o) => sized(o, SIZES.find(({ id }) => o.sizes.includes(id))?.id));
}

/** What is written for these pieces standing there; what is not offered now — a module switched off, a brain that is away — is kept as it was. */
export function asKept(
  standing: readonly Standing[],
  deck: readonly DeckPiece[],
  offers: Offers,
): DeckPiece[] {
  const offered = new Set(offers.flatMap(({ pieces }) => pieces.map(keyOf)));
  const there = new Set(standing.map(keyOf));
  return [
    ...standing.map(({ part, of, size }) => ({
      part,
      ...(of === undefined ? {} : { of }),
      ...(size ? { size } : {}),
    })),
    ...deck.filter((p) => !offered.has(keyOf(p)) && !there.has(keyOf(p))),
    // a part's own piece taken off is said to be; one of its others is simply not named
    ...offers
      .flatMap(({ pieces }) => pieces)
      .filter((o) => o.of === undefined && !there.has(keyOf(o)))
      .map(({ part }): DeckPiece => ({ part, off: true })),
  ];
}
