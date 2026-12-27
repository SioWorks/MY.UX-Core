import type {
  ButtonHTMLAttributes,
  ComponentPropsWithRef,
  CSSProperties,
  HTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

// THE KIT'S PIECES: what every part builds its screens from, in the look
// (look.css): round cards, capsules, round buttons. A part never styles these itself; a change to
// the look reaches every part at once.

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** What a colour means — the only colours a part may give a piece. */
export type Tone = "good" | "ai" | "now" | "needs" | "info";

/** A card: a small label over a title, a hint at its corner; `glow` fills it with the palette's colour, for the one thing that matters now. */
export function Panel({
  label,
  title,
  hint,
  glow,
  order,
  as: Tag = "section",
  className,
  style,
  children,
  ...rest
}: {
  label?: ReactNode;
  title?: ReactNode;
  hint?: ReactNode;
  glow?: boolean;
  /** Its place in the order panels arrive in. */
  order?: number;
  as?: "section" | "article" | "div";
  children?: ReactNode;
} & HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={cx("mx-panel", glow && "glow", className)}
      style={{ ...style, "--mx-i": order ?? 0 } as CSSProperties}
      {...rest}
    >
      {label && <div className="mx-label">{label}</div>}
      {title && <h2 className="mx-title">{title}</h2>}
      {hint && <span className="mx-hint">{hint}</span>}
      {children}
    </Tag>
  );
}

/** The small label above a title. `live` gives it the breathing dot. */
export function Label({ live, children }: { live?: boolean; children: ReactNode }) {
  return <div className={cx("mx-label", live && "live")}>{children}</div>;
}

/** A title inside a part's own panel. */
export function Title({ children }: { children: ReactNode }) {
  return <h3 className="mx-title">{children}</h3>;
}

/** A button; `main` for the one main action of a screen. */
export function Button({
  main,
  className,
  ...props
}: { main?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx("mx-button", main && "main", className)} {...props} />;
}

export function Field({ className, ...props }: ComponentPropsWithRef<"input">) {
  return <input type="text" spellCheck={false} className={cx("mx-field", className)} {...props} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea spellCheck={false} className={cx("mx-textarea", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx("mx-select", className)} {...props} />;
}

/** One of a few ways to see a thing — Live or Source — one pressed at a time. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  /** `note`: what is to be known of it before it is pressed, in the colour of its tone. */
  options: readonly {
    value: T;
    name: string;
    note?: { words: string; tone: "good" | "now" | "needs" };
  }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mx-segments" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.name}
          {o.note && <small className={o.note.tone}>{o.note.words}</small>}
        </button>
      ))}
    </fieldset>
  );
}

/** A row that leads somewhere, as in a place's menu: its sign, its words, and at its end how it stands. */
export function Entry({
  sign,
  end,
  tone,
  className,
  children,
  ...props
}: { sign?: ReactNode; end?: ReactNode; tone?: Tone } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cx("mx-entry", className)} {...props}>
      {sign && <span className="mx-entry-sign">{sign}</span>}
      <span className="mx-entry-name">{children}</span>
      {end && <small className={cx("mx-entry-end", tone)}>{end}</small>}
    </button>
  );
}

/** A label over a menu's rows, and at its end the button for one more of them. */
export function Heading({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-heading">
      <span className="mx-label">{children}</span>
      {action}
    </div>
  );
}

/** A short state, coloured by what it means. */
export function Pill({ tone, children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx("mx-pill", tone)}>{children}</span>;
}

/** A short count, as on a part's tab. */
export function Count({ children }: { children: ReactNode }) {
  return <span className="mx-count">{children}</span>;
}

/** A figure in the dot-matrix face: the number seen first. */
export function Figure({ size, children }: { size?: number; children: ReactNode }) {
  return (
    <div className="mx-figure" style={size ? { fontSize: size } : undefined}>
      {children}
    </div>
  );
}
