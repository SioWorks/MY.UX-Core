import { type NotesAdded, type NotesAddition, nameOf, type PartContext } from "@myux/kit";
import type { ComponentType } from "react";
import { PartReact } from "../../../kit/part";
import { PartFrame, Quiet } from "./PartFrame";

// WHAT A PART ADDS WHERE NOTES ARE SHOWN, held: each piece stands inside the part it belongs
// to — its own context, not the Desk's — and in the frame that holds a part that breaks, so the
// Desk stands when an addition falls.

export function addedBy(
  addition: NotesAddition,
  context: PartContext,
  onSwitchOff: () => void,
): NotesAdded {
  const { id, name } = context.card;
  const held = <P extends object>(Piece: ComponentType<P> | undefined) =>
    Piece &&
    function Held(props: P) {
      return (
        <PartFrame name={name} onSwitchOff={onSwitchOff}>
          <PartReact.Provider value={context}>
            <Piece {...props} />
          </PartReact.Provider>
        </PartFrame>
      );
    };
  /** A name in the tree or over the note: broken, the note's own name stands. */
  const named = <P extends { path: string }>(Piece: ComponentType<P> | undefined) =>
    Piece &&
    function Named(props: P) {
      return (
        <Quiet otherwise={nameOf(props.path)}>
          <PartReact.Provider value={context}>
            <Piece {...props} />
          </PartReact.Provider>
        </Quiet>
      );
    };
  return {
    id,
    fits: addition.fits,
    same: addition.same,
    name: addition.name,
    told: addition.told,
    carry: addition.carry,
    View: held(addition.View) ?? addition.View,
    Head: named(addition.Head),
    Side: held(addition.Side),
    Row: named(addition.Row),
    Block: held(addition.Block),
    Menu: held(addition.Menu),
    Page: held(addition.Page),
    PageSide: held(addition.PageSide),
  };
}
