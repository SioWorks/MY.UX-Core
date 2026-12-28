import { Button, Panel } from "@myux/kit";
import { useLayoutEffect, useRef } from "react";
import { keyOf, type Standing } from "../../../shared/deck";
import { Quiet } from "../plug/PartFrame";
import { type PieceParts, TileOf } from "./Piece";

// THE TRAY: the bar's frame, come down while the deck is arranged, and in it every piece that is not
// on the deck — itself, drawn small. Drawn out it goes where the hand lays it; pressed, behind the
// others. A piece laid back in it is off the deck.

export function Tray({
  spare,
  parts,
  held,
  onTake,
  onAdd,
  onDone,
}: {
  spare: readonly Standing[];
  parts: PieceParts;
  /** The piece in the hand, while it is over the tray. */
  held: string | null;
  onTake: (e: React.PointerEvent<HTMLElement>, piece: Standing, from: HTMLElement) => void;
  /** Pressed: onto the deck, from where it lies here. */
  onAdd: (piece: Standing, from: DOMRect) => void;
  onDone: () => void;
}) {
  const tray = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  // the keys go along, and the deck begins under it
  useLayoutEffect(() => {
    done.current?.focus({ preventScroll: true });
    // as tall as the frame comes down
    const box = tray.current?.closest<HTMLElement>(".shell-pour-in");
    if (!box) return;
    const root = document.documentElement;
    const tell = () => root.style.setProperty("--tray", `${box.offsetHeight}px`);
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(box);
    return () => {
      watch.disconnect();
      root.style.removeProperty("--tray");
    };
  }, []);

  return (
    <div className="shell-tray" ref={tray}>
      <ul className="shell-tray-row" aria-label="Not on the deck">
        {spare.map((piece) => {
          const part = parts.on.find((p) => p.card.id === piece.part);
          if (!part) return null;
          const { card } = part;
          return (
            <li key={keyOf(piece)}>
              <button
                type="button"
                className="shell-spare"
                // what is drawn in it is its picture, and says nothing by itself
                aria-label={piece.name === card.name ? card.name : `${piece.name}, ${card.name}`}
                data-size={piece.size}
                data-held={held === keyOf(piece) || undefined}
                onPointerDown={(e) => {
                  const from = e.currentTarget.querySelector<HTMLElement>(".mx-panel");
                  if (from) onTake(e, piece, from);
                }}
                onClick={(e) => {
                  const from = e.currentTarget.querySelector(".mx-panel");
                  if (from) onAdd(piece, from.getBoundingClientRect());
                }}
              >
                <span className="shell-spare-room" inert>
                  <Panel as="div" title={piece.size ? undefined : card.name}>
                    <Quiet otherwise={card.name}>
                      <TileOf part={part} piece={piece} parts={parts} />
                    </Quiet>
                  </Panel>
                </span>
                <b>{piece.name}</b>
                {piece.name !== card.name && <small>{card.name}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {spare.length === 0 && <p>Every piece is on the deck.</p>}
      <Button main ref={done} onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
