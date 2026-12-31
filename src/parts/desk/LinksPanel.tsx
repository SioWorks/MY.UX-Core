import {
  linksIn,
  nameOf,
  Panel,
  type PartNotes,
  Pill,
  type Pointer,
  resolve,
  shortcutLabel,
  useColoured,
  useNewest,
} from "@myux/kit";
import { memo, type ReactNode, useDeferredValue, useEffect, useMemo, useState } from "react";

// THE NOTE'S LINKS: where it points — each link, and "not there" when it leads
// nowhere — and every note that points at it. Read as the note is written, once
// the letters typed are on the page: they never wait for it.

type Open = (path: string, line?: number) => void;

export function LinksPanel({
  notes,
  imports,
  open,
  text,
  all,
  onOpen,
  onFold,
}: {
  notes: PartNotes;
  /** The open note is of the foundation: its `@` imports are links. */
  imports: boolean;
  open: string;
  text: string;
  all: readonly string[];
  onOpen: Open;
  /** Folds this side away. */
  onFold: () => void;
}) {
  const [pointers, setPointers] = useState<Pointer[]>([]);
  const newest = useNewest();
  const written = useMemo(() => ({ open, text, imports }), [open, text, imports]);
  const read = useDeferredValue(written);

  // who points here: read again when the note changes, and when anything on disk does
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () =>
      void newest(() => notes.pointedFrom(open)).then((r) => r?.ok && setPointers(r.value));
    look();
    const stop = notes.onChange(() => {
      clearTimeout(timer);
      timer = setTimeout(look, 300);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [notes, open, newest]);

  return (
    <Panel label="Links" className="desk-links" order={2}>
      <button
        type="button"
        className="desk-fold"
        aria-label="Fold the links"
        title={`Fold the links — ${shortcutLabel("mod+]")}`}
        onClick={onFold}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="m9 6 6 6-6 6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <section aria-label="From here">
        <div className="mx-label desk-sub">From here</div>
        <FromHere key={read.open} {...read} all={all} onOpen={onOpen} />
      </section>
      <section aria-label="Linked from">
        <div className="mx-label desk-sub">Linked from</div>
        <LinkedFrom key={open} pointers={pointers} onOpen={onOpen} />
      </section>
    </Panel>
  );
}

const FromHere = memo(function FromHere({
  open,
  text,
  imports,
  all,
  onOpen,
}: {
  open: string;
  text: string;
  imports: boolean;
  all: readonly string[];
  onOpen: Open;
}) {
  const coloured = useColoured();
  const out = useMemo(
    () => linksIn(text, imports).map((link) => ({ link, to: resolve(open, link, all) })),
    [text, open, all, imports],
  );
  return (
    <Rows
      of={out}
      row={({ link, to }) => (
        <li key={`${link.from}`}>
          <button type="button" disabled={!to} {...coloured(to)} onClick={() => to && onOpen(to)}>
            {to ? <Pill tone="info">{link.kind}</Pill> : <Pill tone="needs">missing</Pill>}
            <span className="desk-linkname">{to ? nameOf(to) : link.target}</span>
            <small>line {link.line}</small>
          </button>
        </li>
      )}
    />
  );
});

const LinkedFrom = memo(function LinkedFrom({
  pointers,
  onOpen,
}: {
  pointers: readonly Pointer[];
  onOpen: Open;
}) {
  const coloured = useColoured();
  return (
    <Rows
      of={pointers}
      row={(p) => (
        <li key={`${p.path}:${p.line}`}>
          <button type="button" {...coloured(p.path)} onClick={() => onOpen(p.path, p.line)}>
            <span className="desk-linkname">{nameOf(p.path)}</span>
            <small>line {p.line}</small>
          </button>
        </li>
      )}
    />
  );
});

/** How many links are drawn at once: more than one looks through; the next as many come with a press. */
const AT_ONCE = 100;

function Rows<T>({ of, row }: { of: readonly T[]; row: (one: T) => ReactNode }) {
  const [most, setMost] = useState(AT_ONCE);
  if (of.length === 0) return <p className="desk-none">—</p>;
  return (
    <ul className="desk-linklist">
      {of.slice(0, most).map(row)}
      {of.length > most && (
        <li>
          <button type="button" onClick={() => setMost(most + AT_ONCE)}>
            and {(of.length - most).toLocaleString("en")} more
          </button>
        </li>
      )}
    </ul>
  );
}
