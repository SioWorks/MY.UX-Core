import { Button, colourOfName, Field, shortcutLabel } from "@myux/kit";
import { type CSSProperties, useEffect, useRef, useState } from "react";

// THE SPINE: every brain a coloured spine down the side's edge — its name, its
// notes; one press opens it. Above them, what is always read; below, a new
// brain, and the fold. Folded, the spine is all that stays.

const line = {
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const sign = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={d} {...line} />
  </svg>
);
const RING = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="8" {...line} />
    <circle cx="12" cy="12" r="3.5" {...line} />
  </svg>
);
const PLUS = sign("M12 5v14M5 12h14");
const LEFT = sign("m15 6-6 6 6 6");
const RIGHT = sign("m9 6 6 6-6 6");

/** The colour a brain is shown in, as a value the side's styles take. */
export const brainStyle = (name: string, dark: boolean) =>
  ({ "--brain": colourOfName(name)[dark ? "dark" : "light"].fill }) as CSSProperties;

export function Spine({
  brains,
  brain,
  counts,
  always,
  alwaysShown,
  folded,
  dark,
  onPick,
  onAlways,
  onFold,
  onMake,
}: {
  brains: string[];
  brain: string | null;
  /** How many notes each brain holds. */
  counts: Record<string, number>;
  /** How many files are always read. */
  always: number;
  alwaysShown: boolean;
  folded: boolean;
  dark: boolean;
  onPick: (brain: string) => void;
  onAlways: () => void;
  onFold: () => void;
  /** Makes a brain; the refusal in words, or null when it is made. */
  onMake: (name: string) => Promise<string | null>;
}) {
  const [making, setMaking] = useState(false);
  return (
    <nav className="desk-spine" aria-label="Brains">
      <button
        type="button"
        className="desk-spine-always"
        aria-label="Always read"
        aria-pressed={alwaysShown && !folded}
        title={`Always read — ${always} ${always === 1 ? "file" : "files"}`}
        onClick={onAlways}
      >
        {RING}
      </button>
      <span className="desk-spine-rule" />
      <div className="desk-spine-brains">
        {brains.map((b) => {
          const n = counts[b] ?? 0;
          return (
            <button
              key={b}
              type="button"
              className="desk-spine-brain"
              aria-label={b}
              aria-pressed={b === brain}
              title={`${b} · ${n} ${n === 1 ? "note" : "notes"}`}
              style={brainStyle(b, dark)}
              onClick={() => onPick(b)}
            >
              <span className="desk-spine-name">{b}</span>
              <span className="desk-spine-count">{n}</span>
            </button>
          );
        })}
      </div>
      <div className="desk-spine-add-at">
        <button
          type="button"
          className="desk-spine-add"
          aria-label="Make a brain"
          title="Make a brain"
          aria-expanded={making}
          onClick={() => setMaking((m) => !m)}
        >
          {PLUS}
        </button>
        {making && (
          <NewBrain
            onMake={async (name) => {
              const refused = await onMake(name);
              if (!refused) setMaking(false);
              return refused;
            }}
            onClose={() => setMaking(false)}
          />
        )}
      </div>
      <button
        type="button"
        className="desk-spine-fold"
        aria-label={folded ? "Show the brain" : "Fold the brain"}
        title={`${folded ? "Show" : "Fold"} the brain — ${shortcutLabel("mod+[")}`}
        onClick={onFold}
      >
        {folded ? RIGHT : LEFT}
      </button>
    </nav>
  );
}

/** A brain named and made: in a small card beside the spine's +, or in the side itself while there is none. */
export function NewBrain({
  onMake,
  onClose,
}: {
  onMake: (name: string) => Promise<string | null>;
  /** Given, it is a card that closes on Esc or a press outside it. */
  onClose?: () => void;
}) {
  const [name, setName] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const card = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!onClose) return;
    const outside = (e: MouseEvent) => {
      const add = (e.target as Element | null)?.closest?.(".desk-spine-add");
      if (!add && !card.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);
  return (
    <form
      ref={card}
      className={onClose ? "desk-new-brain desk-pop" : "desk-new-brain"}
      onSubmit={async (e) => {
        e.preventDefault();
        const wanted = name.trim();
        if (!wanted) return;
        const no = await onMake(wanted);
        setRefused(no);
        if (!no) setName("");
      }}
    >
      <div className="desk-make">
        <Field
          aria-label="New brain's name"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit">New brain</Button>
      </div>
      {refused && <p className="desk-said">{refused}</p>}
    </form>
  );
}
