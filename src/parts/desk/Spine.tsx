import { Button, colourOfName, Field, shortcutLabel, usePart } from "@myux/kit";
import { type CSSProperties, useEffect, useRef, useState } from "react";

// THE SPINE: every brain a coloured spine down the side's edge — its name, its
// notes; one press opens it. Above them, what is always read; below, a new
// brain; at the foot MY.UX's own sign, behind which its own files stand, and the
// fold. Folded, the spine is all that stays.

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
/** MY.UX's own sign, as on the top bar. */
const MYUX = sign("M6.5 16.5v-9l5.5 5.5 5.5-5.5v9");

/** The colour a brain is shown in, as a value the side's styles take. */
export const brainStyle = (name: string, dark: boolean) =>
  ({ "--brain": colourOfName(name)[dark ? "dark" : "light"].fill }) as CSSProperties;

export function Spine({
  brains,
  brain,
  counts,
  wrote,
  always,
  alwaysShown,
  folded,
  dark,
  own,
  onPick,
  onActions,
  onAlways,
  onOwn,
  onFold,
  onMake,
}: {
  brains: string[];
  brain: string | null;
  /** How many notes each brain holds. */
  counts: Record<string, number>;
  /** The brains MY.UX wrote in by itself, not accepted yet; "" for what stands at the home's top. */
  wrote: ReadonlySet<string>;
  /** How many files are always read. */
  always: number;
  alwaysShown: boolean;
  folded: boolean;
  dark: boolean;
  /** MY.UX's own files: whether they are shown, and how many an update changed; null where there are none. */
  own: { shown: boolean; changed: number } | null;
  onPick: (brain: string) => void;
  /** Its actions, asked for by a right-click where the pointer is. */
  onActions: (brain: string, at: { x: number; y: number }) => void;
  onAlways: () => void;
  onOwn: () => void;
  onFold: () => void;
  /** Makes a brain; the refusal in words, or null when it is made. */
  onMake: (name: string) => Promise<string | null>;
}) {
  const [making, setMaking] = useState(false);
  const spine = useRef<HTMLElement>(null);
  /** Without a brain the side asks for the first one's name itself: the + leads there, and opens no second field. */
  const isAsked = brain === null && !folded && !own?.shown;
  if (isAsked && making) setMaking(false);
  const toField = () =>
    spine.current?.parentElement?.querySelector<HTMLElement>(".desk-new-brain input")?.focus();
  return (
    <nav className="desk-spine" ref={spine} aria-label="Brains">
      <button
        type="button"
        className="desk-spine-always"
        aria-label="Always read"
        aria-pressed={alwaysShown && !folded && !own?.shown}
        aria-description={wrote.has("") ? "MY.UX wrote in it" : undefined}
        title={`Always read — ${always} ${always === 1 ? "file" : "files"}`}
        onClick={onAlways}
      >
        {RING}
        {wrote.has("") && (folded || !alwaysShown || own?.shown) && (
          <span className="desk-spine-wrote" />
        )}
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
              aria-pressed={b === brain && !own?.shown}
              aria-description={wrote.has(b) ? "MY.UX wrote in it" : undefined}
              title={`${b} · ${n} ${n === 1 ? "note" : "notes"}${wrote.has(b) ? " · MY.UX wrote in it" : ""}`}
              style={brainStyle(b, dark)}
              onClick={() => onPick(b)}
              onContextMenu={(e) => {
                e.preventDefault();
                onActions(b, { x: e.clientX, y: e.clientY });
              }}
            >
              <span className="desk-spine-name">{b}</span>
              <span className="desk-spine-count">{n}</span>
              {wrote.has(b) && (folded || b !== brain || own?.shown) && (
                <span className="desk-spine-wrote" />
              )}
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
          aria-expanded={isAsked ? undefined : making}
          onClick={() => (isAsked ? toField() : setMaking((m) => !m))}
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
      {own && (
        <button
          type="button"
          className="desk-spine-own"
          aria-label="MY.UX's own files"
          aria-pressed={own.shown && !folded}
          title={`MY.UX's own files${own.changed ? " · changed by an update" : ""}`}
          onClick={onOwn}
        >
          {MYUX}
          {own.changed > 0 && <span className="desk-spine-wrote" />}
        </button>
      )}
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
  const { modules } = usePart();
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
          placeholder="Its name"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit">New brain</Button>
      </div>
      {refused && <p className="desk-said">{refused}</p>}
      {modules && (
        <button type="button" className="desk-to-modules" onClick={modules}>
          Or add one from Modules
        </button>
      )}
    </form>
  );
}
