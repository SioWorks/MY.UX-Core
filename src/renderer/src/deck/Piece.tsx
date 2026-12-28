import { useEffect } from "react";
import { NotesAddedReact, PartReact } from "../../../kit/part";
import type { Standing } from "../../../shared/deck";
import { Quiet } from "../plug/PartFrame";
import { type Fitting, NOTHING, type useParts } from "../workbench/useParts";
import type { DeckState } from "./useDeck";

// A PIECE DRAWN: the part's tile, inside the part, told its size and what of the part it shows. And
// each part asked what pieces it has.

export type PieceParts = Pick<ReturnType<typeof useParts>, "on" | "shows" | "contexts" | "added">;

export function TileOf({
  part,
  piece,
  parts: { shows, contexts, added },
}: {
  part: Fitting;
  piece: Standing;
  parts: PieceParts;
}) {
  const { Tile } = part.definition;
  return (
    <PartReact.Provider value={contexts.get(part.card.id) ?? null}>
      <NotesAddedReact.Provider value={part === shows ? added : NOTHING}>
        <Tile size={piece.size ?? "m"} of={piece.of} />
      </NotesAddedReact.Provider>
    </PartReact.Provider>
  );
}

function Asked({
  id,
  use,
  onSaid,
}: {
  id: string;
  use: NonNullable<Fitting["definition"]["usePieces"]>;
  onSaid: DeckState["onSaid"];
}) {
  const pieces = use();
  useEffect(() => onSaid(id, pieces), [id, pieces, onSaid]);
  return null;
}

/** Asks every part that has more than one piece what they are, and hears of it when they change. */
export function Offering({
  parts: { on, contexts },
  onSaid,
}: {
  parts: PieceParts;
  onSaid: DeckState["onSaid"];
}) {
  return on.map(
    ({ card, definition: { usePieces } }) =>
      usePieces && (
        <Quiet key={card.id}>
          <PartReact.Provider value={contexts.get(card.id) ?? null}>
            <Asked id={card.id} use={usePieces} onSaid={onSaid} />
          </PartReact.Provider>
        </Quiet>
      ),
  );
}
