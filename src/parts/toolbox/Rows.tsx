import { usePart } from "@myux/kit";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { figure } from "./box";
import { Sign } from "./signs";

// THE ROWS of a layer: one thing in each; those that belong together under a word, or in a folder that
// opens and closes. How a folder was left is kept on this computer, for this home.

/** Brings a row into view within its own layer; the page around it stays. */
export function intoView(row: HTMLElement | null) {
  const layer = row?.closest<HTMLElement>(".toolbox-scroll");
  if (!row || !layer) return;
  const [its, all] = [row.getBoundingClientRect(), layer.getBoundingClientRect()];
  const over = its.bottom - all.bottom;
  // under the name of its folder, which stays at the top
  const under = all.top + 36 - its.top;
  // with a little of what comes after it
  if (over > 0) layer.scrollTop += over + 48;
  else if (under > 0) layer.scrollTop -= under + 12;
}

export function Row({
  sign,
  name,
  end,
  now,
  tone,
  title,
  onPress,
  children,
}: {
  sign?: ReactNode;
  name: string;
  end?: ReactNode;
  now?: boolean;
  tone?: "runs";
  title?: string;
  /** Left out where there is nothing behind it. */
  onPress?: () => void;
  /** A switch, beside what is pressed. */
  children?: ReactNode;
}) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (now) intoView(row.current);
  }, [now]);
  const inside = (
    <>
      {sign}
      <span className="toolbox-row-name">{name}</span>
      {end !== undefined && <small className="toolbox-row-end">{end}</small>}
    </>
  );
  return (
    <li ref={row} className="toolbox-row" data-now={now || undefined} data-tone={tone}>
      {onPress ? (
        <button
          type="button"
          className="toolbox-row-go"
          aria-current={now || undefined}
          title={title}
          onClick={onPress}
        >
          {inside}
        </button>
      ) : (
        <span className="toolbox-row-still" title={title}>
          {inside}
        </span>
      )}
      {children}
    </li>
  );
}

/** Rows that belong together, under a word for them. */
export function Group({
  name,
  many,
  action,
  children,
}: {
  name?: string;
  many?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="toolbox-group" aria-label={name}>
      {name && (
        <header className="toolbox-group-head">
          <h3 className="toolbox-group-name">{name}</h3>
          {many !== undefined && <small className="toolbox-row-end">{figure(many)}</small>}
          {action}
        </header>
      )}
      <ul className="toolbox-rows">{children}</ul>
    </section>
  );
}

/** A folder with more than this in it begins closed, so that one sees at once what else is there. */
export const MANY = 12;

const keyOf = (home: string) => `myux.toolbox.folders:${home}`;
/** The folders the person opened or closed here, by name. */
function leftAs(home: string): Record<string, boolean> {
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(home)) ?? "null") as unknown;
    return kept && typeof kept === "object" ? (kept as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/** What came from one place, or lies in one folder. */
export function Folder({
  id,
  name,
  many,
  begins = many <= MANY,
  holds,
  sign,
  children,
}: {
  /** What its state is kept by: one name for each folder of the toolbox. */
  id: string;
  name: string;
  many: number;
  /** Whether it is open until the person says otherwise. */
  begins?: boolean;
  /** Whether what is looked at lies in it: then it opens, wherever that was asked for. */
  holds: boolean;
  /** Beside its number: that it is held, or what waits in it. */
  sign?: ReactNode;
  children: ReactNode;
}) {
  const { home } = usePart();
  const [isOpen, setOpen] = useState(() => holds || (leftAs(home.key)[id] ?? begins));
  useEffect(() => {
    if (holds) setOpen(true);
  }, [holds]);
  const turn = () => {
    setOpen(!isOpen);
    localStorage.setItem(keyOf(home.key), JSON.stringify({ ...leftAs(home.key), [id]: !isOpen }));
  };
  return (
    <section className="toolbox-group" aria-label={name}>
      {/* closed over what is looked at, it stands for it, and the colour runs on from here */}
      <h3 className="toolbox-row toolbox-folder" data-now={(!isOpen && holds) || undefined}>
        <button type="button" className="toolbox-row-go" aria-expanded={isOpen} onClick={turn}>
          <i className="toolbox-caret" />
          <Sign of="folder" size={17} />
          <span className="toolbox-row-name">{name}</span>
          {sign}
          <small className="toolbox-row-end">{figure(many)}</small>
        </button>
      </h3>
      {isOpen && (
        <div className="toolbox-unfolds">
          <ul className="toolbox-rows">{children}</ul>
        </div>
      )}
    </section>
  );
}
