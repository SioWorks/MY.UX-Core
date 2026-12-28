import type { PieceOffer } from "@myux/kit";
import { useCallback, useMemo, useState } from "react";
import {
  asKept,
  type DeckPiece,
  keyOf,
  type Offers,
  type Standing,
  standingOn,
  type TileSize,
  waiting,
} from "../../../shared/deck";
import type { Fitting } from "../workbench/useParts";
import { putAt } from "./spots";

// WHAT STANDS ON THE DECK, and what waits in the tray: the parts say what they offer, the home's
// my.ux.json which of it stands there, in which order and how large. While a piece is held, the
// order is the hand's own; let go, it is written.

export function useDeck({
  on,
  deck,
  onDeck,
}: {
  on: readonly Fitting[];
  deck: readonly DeckPiece[] | undefined;
  onDeck: (deck: DeckPiece[]) => void;
}) {
  const [said, setSaid] = useState<Record<string, readonly PieceOffer[] | null>>({});
  /** The pieces as they would stand, while one is held. */
  const [trying, setTrying] = useState<Standing[] | null>(null);

  const offers = useMemo<Offers>(
    () =>
      on.map(({ card, definition: { sizes = [], usePieces } }) => {
        const pieces = said[card.id];
        return {
          // a part that has not looked yet has its whole at least
          pieces: (pieces ?? [{ name: card.name }]).map((p) => ({ part: card.id, sizes, ...p })),
          all: !usePieces || Boolean(pieces),
        };
      }),
    [on, said],
  );
  const kept = useMemo(() => standingOn(deck ?? [], offers), [deck, offers]);
  const standing = trying ?? kept;
  const put = useCallback(
    (next: Standing[]) => {
      setTrying(null);
      onDeck(asKept(next, deck ?? [], offers));
    },
    [onDeck, deck, offers],
  );
  const at = (key: string) => standing.findIndex((p) => keyOf(p) === key);

  return {
    standing,
    spare: useMemo(() => waiting(standing, offers), [standing, offers]),
    /** What a part says it offers. */
    onSaid: useCallback(
      (part: string, pieces: readonly PieceOffer[] | null) =>
        setSaid((s) => (s[part] === pieces ? s : { ...s, [part]: pieces })),
      [],
    ),
    /** Shows them so, and writes nothing yet; null, they stand as before. */
    tryOut: setTrying,
    put,
    resize: (key: string, size: TileSize) =>
      put(standing.map((p) => (keyOf(p) === key ? { ...p, size } : p))),
    takeOff: (key: string) => put(standing.filter((p) => keyOf(p) !== key)),
    /** From the tray onto the deck, behind the others. */
    add: (piece: Standing) => put([...standing, piece]),
    /** One place earlier or later. */
    step: (key: string, by: -1 | 1) => {
      const [i, piece] = [at(key), standing[at(key)]];
      if (!piece || i + by < 0 || i + by >= standing.length) return;
      put(
        putAt(
          standing.filter((p) => p !== piece),
          piece,
          i + by,
        ),
      );
    },
  };
}
export type DeckState = ReturnType<typeof useDeck>;
