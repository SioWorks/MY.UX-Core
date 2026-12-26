import { type CSSProperties, createContext, useCallback, useContext } from "react";
import eight from "../../palettes/eight.json";
import type { Result } from "../shared/bridge";
import { COLOURS, type Coloured } from "../shared/colours";
import { usePart } from "./part";

// THE EIGHT: the colours a person gives a file or a folder, from palettes/eight.json, the same in
// every palette. A list that names a file spreads `coloured(path)` on its row, and that is all: the
// row takes its colours, and a right-click on it finds the file (docs/the-desk.md).

const ROLES = ["background", "text", "full"] as const;

/** The eight as the look's values, for light or dark: `--mx-red-background`; `-pill`, a name's colour on the row that is lit. */
export function eightIn(mode: "light" | "dark"): [string, string][] {
  const other = eight[mode === "light" ? "dark" : "light"];
  return COLOURS.flatMap(({ id }) => [
    ...ROLES.map((role): [string, string] => [`--mx-${id}-${role}`, eight[mode][id][role]]),
    [`--mx-${id}-pill`, other[id].text],
  ]);
}

/** The colours given in this home, and the way to give them. */
export type PartColours = {
  /** What this file or folder was given. */
  of(path: string): Coloured;
  /** Every path that was given a colour. */
  paths: string[];
  choose(path: string, given: Coloured): Promise<Result<unknown>>;
  /** A note renamed outside MY.UX and known again. */
  follow(from: string, to: string): Promise<Result<unknown>>;
};

const NONE: PartColours = {
  of: () => ({}),
  paths: [],
  choose: async () => ({ ok: false, reason: "no-home" }),
  follow: async () => ({ ok: false, reason: "no-home" }),
};
export const ColoursReact = createContext<PartColours>(NONE);

/** Inside a part whose card names "notes": the colours of files and folders. */
export function useColours(): PartColours {
  const { notes } = usePart();
  const colours = useContext(ColoursReact);
  return notes ? colours : NONE;
}

/** What a row is given so that it shows its file's colours. */
export type ColouredRow = { "data-file"?: string; "data-own"?: string; style?: CSSProperties };

/** For the rows of a list: `<button {...coloured(path)}>`; `open` for the one whose note is open. */
export function useColoured(): (path: string | null | undefined, open?: boolean) => ColouredRow {
  const { of } = useColours();
  return useCallback(
    (path, open = false) => {
      if (!path) return {};
      const { background, text } = of(path);
      if (!background && !text) return { "data-file": path };
      const value = (id: string | undefined, role: string) => id && `var(--mx-${id}-${role})`;
      return {
        "data-file": path,
        "data-own": [background && "background", text && "text", open && "open"]
          .filter(Boolean)
          .join(" "),
        style: {
          "--own-background": value(background, "background"),
          "--own-full": value(background, "full"),
          "--own-text": value(text, "text"),
          "--own-pill": value(text, "pill"),
        } as CSSProperties,
      };
    },
    [of],
  );
}
