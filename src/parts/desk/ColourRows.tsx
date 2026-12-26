import { COLOURS, type Coloured, REFUSED, useColours } from "@myux/kit";
import type { CSSProperties } from "react";

// A FILE'S OR A FOLDER'S COLOURS, in its menu: a row for its background, a row for its name, each
// the eight and none. Chosen, it shows at once, and the menu stays, so both can be tried.

const ROWS = [
  { what: "background", name: "Background" },
  { what: "text", name: "Text" },
] as const;

export function ColourRows({ path, say }: { path: string; say: (text: string) => void }) {
  const colours = useColours();
  const now = colours.of(path);
  const give = async (given: Coloured) => {
    const r = await colours.choose(path, given);
    if (!r.ok) say(REFUSED[r.reason]);
  };
  return (
    <>
      {ROWS.map(({ what, name }) => (
        // biome-ignore lint/a11y/useSemanticElements: a menu's group of choices, not a form's
        <div key={what} role="group" aria-label={name} className="desk-colours">
          <span aria-hidden="true">{name}</span>
          <div>
            {[null, ...COLOURS].map((c) => (
              <button
                key={c?.id ?? "none"}
                type="button"
                role="menuitemradio"
                className={`desk-colour ${c ? what : "none"}`}
                aria-checked={now[what] === c?.id}
                aria-label={c?.name ?? "None"}
                title={c?.name ?? "None"}
                style={
                  c
                    ? ({
                        "--colour": `var(--mx-${c.id}-${what})`,
                        "--edge": `var(--mx-${c.id}-text)`,
                      } as CSSProperties)
                    : undefined
                }
                onClick={() => void give({ ...now, [what]: c?.id })}
              >
                {c && what === "text" && "A"}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
