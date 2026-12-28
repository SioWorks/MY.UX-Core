import { Button } from "@myux/kit";
import { type ReactNode, useEffect, useRef } from "react";
import { type DeckPiece, keyOf } from "../../../shared/deck";
import type { Fitting } from "../workbench/useParts";
import { Deck } from "./Deck";
import { Offering, type PieceParts } from "./Piece";
import { Tray } from "./Tray";
import { useDeck } from "./useDeck";
import { useGlide } from "./useGlide";
import { useHand } from "./useHand";
import "./deck.css";

// THE DECK AND ITS TRAY, put together: they stand in two places — the page, and the bar's frame — and
// share the pieces, the hand that carries one from here to there, and the way each glides to its place.

export function useArranging({
  parts,
  deck: kept,
  onDeck,
  arranging,
  onArrange,
  onSwitchOff,
}: {
  parts: PieceParts;
  deck: readonly DeckPiece[] | undefined;
  onDeck: (deck: DeckPiece[]) => void;
  arranging: boolean;
  onArrange: (arranging: boolean) => void;
  onSwitchOff: (part: Fitting) => void;
}): {
  /** What the bar comes down with, while the deck is arranged. */
  tray: ReactNode;
  /** The deck's page, under this head. */
  page: (head: ReactNode) => ReactNode;
} {
  const ground = useRef<HTMLElement>(null);
  const deck = useDeck({ on: parts.on, deck: kept, onDeck });
  const { before } = useGlide(ground);
  const { held, take } = useHand({
    ground,
    standing: deck.standing,
    onTry: (next) => {
      before();
      deck.tryOut(next);
    },
    onPut: (next, from) => {
      before(from);
      deck.put(next);
    },
  });

  // Esc is done, too; a piece in the hand goes back first
  const arrange = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!arranging) return;
    const done = (e: KeyboardEvent) => e.key === "Escape" && onArrange(false);
    window.addEventListener("keydown", done);
    return () => {
      window.removeEventListener("keydown", done);
      // the keys go back where they came from
      requestAnimationFrame(() => {
        if (document.activeElement === document.body)
          arrange.current?.focus({ preventScroll: true });
      });
    };
  }, [arranging, onArrange]);

  return {
    tray: arranging && (
      <Tray
        spare={deck.spare}
        parts={parts}
        held={held}
        onTake={take}
        onAdd={(piece, from) => {
          before(new Map([[keyOf(piece), from]]));
          deck.add(piece);
        }}
        onDone={() => onArrange(false)}
      />
    ),
    page: (head) => (
      <>
        <Offering parts={parts} onSaid={deck.onSaid} />
        <div className={`shell-deck-head${arranging ? " away" : ""}`} inert={arranging}>
          {head}
          <Button ref={arrange} onClick={() => onArrange(true)}>
            Arrange
          </Button>
        </div>
        <Deck
          ground={ground}
          parts={parts}
          deck={deck}
          arranging={arranging}
          held={held}
          before={before}
          onTake={take}
          onSwitchOff={onSwitchOff}
        />
      </>
    ),
  };
}
