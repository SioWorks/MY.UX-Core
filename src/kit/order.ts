import { createContext, useContext } from "react";
import type { Result } from "../shared/bridge";
import { usePart } from "./part";

// THE ORDER a person gave what is in a folder, and the way to give one (docs/the-desk.md). Kept with
// the home, as the colours are.

export type PartOrder = {
  /** The names in this folder in the order they were put in; undefined for one that stands A to Z. */
  of(folder: string): readonly string[] | undefined;
  /** Every path that was given a place. */
  paths: string[];
  /** Puts what is in a folder in this order; `null`, A to Z again. */
  choose(folder: string, names: string[] | null): Promise<Result<unknown>>;
};

const NONE: PartOrder = {
  of: () => undefined,
  paths: [],
  choose: async () => ({ ok: false, reason: "no-home" }),
};
export const OrderReact = createContext<PartOrder>(NONE);

/** Inside a part whose card names "notes": the order of files and folders. */
export function useOrder(): PartOrder {
  const { notes } = usePart();
  const order = useContext(OrderReact);
  return notes ? order : NONE;
}

export { inOrder } from "../shared/order";
