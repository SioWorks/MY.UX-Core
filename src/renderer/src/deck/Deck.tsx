import { Panel, Segments } from "@myux/kit";
import type { KeyboardEvent, RefObject } from "react";
import { keyOf, SIZES, type Standing } from "../../../shared/deck";
import { PartFrame } from "../plug/PartFrame";
import type { Fitting } from "../workbench/useParts";
import { type PieceParts, TileOf } from "./Piece";
import type { DeckState } from "./useDeck";

// THE DECK: the pieces of the parts that are on, on a ground of four fields side by side, in the
// order and the sizes the person gave them. While it is arranged, a piece is no more than itself: it
// is moved, made larger or smaller, taken off; what is in it is not pressed.

const CROSS = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

export function Deck({
  ground,
  parts,
  deck: { standing, resize, takeOff, step },
  arranging,
  held,
  before,
  onTake,
  onSwitchOff,
}: {
  ground: RefObject<HTMLElement | null>;
  parts: PieceParts;
  deck: DeckState;
  /** It is arranged now. */
  arranging: boolean;
  /** The piece in the hand: its place is kept free. */
  held: string | null;
  /** Said right before the pieces change. */
  before: () => void;
  onTake: (e: React.PointerEvent<HTMLElement>, piece: Standing, from: HTMLElement) => void;
  onSwitchOff: (part: Fitting) => void;
}) {
  const changing = (change: () => void) => {
    before();
    change();
  };
  /** With the keys: Alt and an arrow moves the piece one place, Delete takes it off. */
  const keys = (key: string) => (e: KeyboardEvent<HTMLElement>) => {
    if (!arranging || e.target !== e.currentTarget) return;
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (by && e.altKey) changing(() => step(key, by as -1 | 1));
    else if (e.key === "Delete" || e.key === "Backspace") changing(() => takeOff(key));
    else return;
    e.preventDefault();
  };
  return (
    <div className="shell-fields">
      <section
        className={`shell-deck${arranging ? " arranging" : ""}`}
        aria-label="Deck"
        ref={ground}
      >
        {standing.map((piece, i) => {
          const part = parts.on.find((p) => p.card.id === piece.part);
          if (!part) return null;
          const { card } = part;
          const [key, { size, of, sizes }] = [keyOf(piece), piece];
          const name = of === undefined ? card.name : `${card.name}: ${piece.name}`;
          return (
            <Panel
              key={key}
              as="article"
              aria-label={name}
              data-part={card.id}
              data-piece={key}
              data-size={size}
              data-held={held === key || undefined}
              // a piece made for its size begins with what it shows; the bar and the deck's menu name it
              title={size ? undefined : card.name}
              order={i}
              tabIndex={arranging ? 0 : undefined}
              onKeyDown={keys(key)}
              onPointerDown={(e) => {
                const at = e.target as Element;
                if (arranging && !at.closest(".shell-size")) onTake(e, piece, e.currentTarget);
              }}
            >
              <div className="shell-piece" inert={arranging}>
                <PartFrame name={card.name} onSwitchOff={() => onSwitchOff(part)}>
                  <TileOf part={part} piece={piece} parts={parts} />
                </PartFrame>
              </div>
              {arranging && (
                <div className="shell-size">
                  {size && sizes.length > 1 && (
                    <Segments
                      label={`Size of ${name}`}
                      options={SIZES.filter(({ id }) => sizes.includes(id)).map((s) => ({
                        value: s.id,
                        name: s.name,
                      }))}
                      value={size}
                      onChange={(to) => changing(() => resize(key, to))}
                    />
                  )}
                  <button
                    type="button"
                    className="shell-off"
                    aria-label={`Remove ${name} from the deck`}
                    title={`Remove ${name} from the deck`}
                    onClick={() => changing(() => takeOff(key))}
                  >
                    {CROSS}
                  </button>
                </div>
              )}
            </Panel>
          );
        })}
      </section>
    </div>
  );
}
