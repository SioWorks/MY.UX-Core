import { useEffect, useRef } from "react";

// THE KEYS: one owner for each key press. A part asks for a combination
// ("mod+s" — ⌘ on a Mac, Ctrl elsewhere); the kit listens once, for all.

const isMac = typeof navigator !== "undefined" && navigator.userAgent.includes("Mac");
const owners = new Map<string, { current: () => void }>();
let listening = false;

/** Whether the system's own key for commands is held: ⌘ on a Mac, where Ctrl and a press is the right-click; Ctrl elsewhere. */
export const holdsMod = (event: KeyboardEvent | MouseEvent): boolean =>
  isMac ? event.metaKey : event.ctrlKey;

/** What the keys beside the letters write on a keyboard with Latin ones. */
const BESIDE: Record<string, string> = { BracketLeft: "[", BracketRight: "]" };

/** The key pressed. A keyboard with letters of its own — Cyrillic, Greek, Hebrew — says those; there it is the Latin letter in the same place, as in every other program. */
function keyOf({ key, code }: KeyboardEvent): string {
  const isOther = /^\p{L}$/u.test(key) && !/^\p{Script=Latin}$/u.test(key);
  return ((isOther && (/^Key([A-Z])$/.exec(code)?.[1] ?? BESIDE[code])) || key).toLowerCase();
}

/** A press as a combination: "mod+s". */
export function comboOf(event: KeyboardEvent): string {
  return `${holdsMod(event) ? "mod+" : ""}${keyOf(event)}`;
}

function listen(): void {
  if (listening) return;
  listening = true;
  window.addEventListener("keydown", (event) => {
    const owner = owners.get(comboOf(event));
    if (!owner) return;
    event.preventDefault();
    owner.current();
  });
}

/** Gives a key combination to one action while the part using it is on screen. */
export function useShortcut(combo: string, run: () => void): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    listen();
    if (owners.has(combo)) console.error(`${combo} already has an owner`);
    owners.set(combo, latest);
    return () => {
      if (owners.get(combo) === latest) owners.delete(combo);
    };
  }, [combo]);
}

/** How a combination is written for this system: "⌘S" on a Mac, "Ctrl+S" elsewhere. */
export function shortcutLabel(combo: string): string {
  const key = combo.replace("mod+", "").toUpperCase();
  return combo.startsWith("mod+") ? (isMac ? `⌘${key}` : `Ctrl+${key}`) : key;
}
