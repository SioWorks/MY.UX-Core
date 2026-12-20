import { type ComponentType, createContext, type ReactNode, useContext } from "react";
import type { Bridge } from "../shared/bridge";

/** The plug this core offers. A part's card names the plug it fits. */
export const PLUG = 1;

/** What a part may ask the core for. A part gets only what its card names. */
export type PartNeed = "notes";

/** A part's card: the "myux" section of its package.json, with its version. */
export type PartCard = {
  id: string;
  name: string;
  version: string;
  plug: number;
  needs: PartNeed[];
  runs: ("desktop" | "web")[];
};

/** The notes, as a part that names "notes" is given them. */
export type PartNotes = Pick<Bridge, "brains" | "onChange"> & Bridge["notes"];

/** What the core hands a part. */
export type PartContext = {
  card: PartCard;
  home: { name: string };
  /** Given only to a part whose card names "notes". */
  notes?: PartNotes;
  /** Opens one of the part's pages; its first, when none is named. */
  open(page?: string): void;
  /** Back to the dashboard. */
  leave(): void;
};

export type PartPage = { id: string; title: string; Page: ComponentType };

/**
 * What a part gives the core: its tile for the deck, its pages — the first opens from its tab —
 * and, if it has one, a short count for its tab.
 */
export type PartDefinition = {
  Tile: ComponentType;
  pages: PartPage[];
  Badge?: ComponentType;
  /** Its tile takes the deck's whole width. */
  wide?: boolean;
  /** Its icon on the top bar, 24 by 24, drawn in currentColor. */
  icon?: ReactNode;
};

export function definePart(definition: PartDefinition): PartDefinition {
  return definition;
}

export const PartReact = createContext<PartContext | null>(null);

/** Inside a part: what the core handed it. */
export function usePart(): PartContext {
  const part = useContext(PartReact);
  if (!part) throw new Error("usePart() is used outside a part");
  return part;
}
