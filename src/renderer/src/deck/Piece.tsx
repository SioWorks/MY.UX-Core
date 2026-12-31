import type { NotesAdded, PartContext } from "@myux/kit";
import { memo, useEffect } from "react";
import { NotesAddedReact, PartReact } from "../../../kit/part";
import type { Standing, TileSize } from "../../../shared/deck";
import { Quiet } from "../plug/PartFrame";
import { type Fitting, NOTHING, type useParts } from "../workbench/useParts";
import type { DeckState } from "./useDeck";

// A PIECE DRAWN: the part's tile, inside the part, told its size and what of the part it shows. And
// each part asked what pieces it has.

export type PieceParts = Pick<
  ReturnType<typeof useParts>,
  "on" | "shows" | "contexts" | "added"
> & {
  /** The day, and light or dark: what a tile may have read while it was drawn. */
  since: string;
};

/** The tile itself, drawn again for what it shows, and not for a piece carried past it or a menu over it. */
const Drawn = memo(function Drawn({
  part,
  size,
  of,
  context,
  added,
}: {
  part: Fitting;
  size: TileSize;
  of?: string;
  context: PartContext | null;
  added: NotesAdded[];
  since: string;
}) {
  const { Tile } = part.definition;
  return (
    <PartReact.Provider value={context}>
      <NotesAddedReact.Provider value={added}>
        <Tile size={size} of={of} />
      </NotesAddedReact.Provider>
    </PartReact.Provider>
  );
});

export const TileOf = ({
  part,
  piece,
  parts: { shows, contexts, added, since },
}: {
  part: Fitting;
  piece: Standing;
  parts: PieceParts;
}) => (
  <Drawn
    part={part}
    size={piece.size ?? "m"}
    of={piece.of}
    context={contexts.get(part.card.id) ?? null}
    added={part === shows ? added : NOTHING}
    since={since}
  />
);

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
