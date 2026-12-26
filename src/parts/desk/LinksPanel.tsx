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
import { useEffect, useMemo, useState } from "react";

// THE NOTE'S LINKS: where it points — each link, and "not there" when it leads
// nowhere — and every note that points at it. Read as the note is written.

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
  onOpen: (path: string, line?: number) => void;
  /** Folds this side away. */
  onFold: () => void;
}) {
  const [pointers, setPointers] = useState<Pointer[]>([]);
  const newest = useNewest();
  const coloured = useColoured();

  const out = useMemo(
    () => linksIn(text, imports).map((link) => ({ link, to: resolve(open, link, all) })),
    [text, open, all, imports],
  );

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
        {out.length === 0 ? (
          <p className="desk-none">—</p>
        ) : (
          <ul className="desk-linklist">
            {out.map(({ link, to }) => (
              <li key={`${link.from}`}>
                <button
                  type="button"
                  disabled={!to}
                  {...coloured(to)}
                  onClick={() => to && onOpen(to)}
                >
                  {to ? <Pill tone="info">{link.kind}</Pill> : <Pill tone="needs">not there</Pill>}
                  <span className="desk-linkname">{to ? nameOf(to) : link.target}</span>
                  <small>line {link.line}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Pointed to by">
        <div className="mx-label desk-sub">Pointed to by</div>
        {pointers.length === 0 ? (
          <p className="desk-none">—</p>
        ) : (
          <ul className="desk-linklist">
            {pointers.map((p) => (
              <li key={`${p.path}:${p.line}`}>
                <button type="button" {...coloured(p.path)} onClick={() => onOpen(p.path, p.line)}>
                  <span className="desk-linkname">{nameOf(p.path)}</span>
                  <small>line {p.line}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Panel>
  );
}
