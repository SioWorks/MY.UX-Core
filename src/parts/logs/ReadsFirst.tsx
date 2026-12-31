import { Field, nameOf, Panel, useColoured } from "@myux/kit";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { tint } from "./colour";
import { isLog } from "./read";
import type { Read, Reading } from "./useReading";

// WHAT THE AI READS FIRST, beside a new log: every file in the order it is read — what every
// session reads, what the series reads, its last summary, what only this session needs — each
// with its words, and how many that is before the first prompt. The series' notes and this
// session's are chosen here; nothing is written until the log is made.

/** How many notes are offered while one is looked for. */
const OFFERED = 6;

function Row({
  n,
  read,
  from,
  onOut,
}: {
  n: number;
  read: Read;
  /** Whose list it is taken out of, in words. */
  from: string;
  onOut?: () => void;
}) {
  const coloured = useColoured();
  return (
    <li className="logs-reads-row" {...coloured(read.path)}>
      <span className="logs-reads-n">{n}</span>
      <span className="logs-reads-name" title={read.path ?? undefined}>
        {read.name}
      </span>
      {read.words === null ? (
        <small className="logs-reads-words needs">missing</small>
      ) : (
        <small className="logs-reads-words">{read.words}</small>
      )}
      {onOut && (
        <button
          type="button"
          className="logs-reads-out"
          aria-label={`Remove ${read.name} from ${from}`}
          title={`Remove it from ${from}`}
          onClick={(e) => {
            // the row goes: the keys stay with its list
            const list = e.currentTarget.closest("section");
            onOut();
            list?.querySelector<HTMLElement>(".logs-reads-add")?.focus();
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M7 7l10 10M17 7L7 17"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </li>
  );
}

/** A note looked for by its name and put into a list. */
function AddNote({
  to,
  notes,
  onAdd,
}: {
  /** Whose list it goes into, in words. */
  to: string;
  notes: readonly string[];
  onAdd: (path: string) => void;
}) {
  const coloured = useColoured();
  const [query, setQuery] = useState<string | null>(null);
  const found = useMemo(() => {
    const words = (query ?? "").trim().toLowerCase();
    const name = (p: string) => nameOf(p).toLowerCase();
    // the notes whose name begins so come first; logs, which are rarely meant, last
    const rank = (p: string) => (isLog(p) ? 2 : 0) + (name(p).startsWith(words) ? 0 : 1);
    return notes
      .filter((p) => name(p).includes(words))
      .sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b)))
      .slice(0, OFFERED);
  }, [notes, query]);
  // what is found stands in sight, also at the foot of a long list
  const box = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (found) box.current?.scrollIntoView({ block: "nearest" });
  }, [found]);
  // closed by a choice or by Escape, the keys go back to where it was opened
  const back = useRef(false);
  const close = () => {
    back.current = true;
    setQuery(null);
  };
  if (query === null)
    return (
      <button
        ref={(it) => {
          if (it && back.current) it.focus();
          back.current = false;
        }}
        type="button"
        className="logs-reads-add"
        aria-label={`Add a note to ${to}`}
        onClick={() => setQuery("")}
      >
        + Add a note
      </button>
    );
  const add = (path: string) => {
    onAdd(path);
    close();
  };
  return (
    <fieldset
      ref={box}
      className="logs-reads-find"
      aria-label={`Notes for ${to}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery(null);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        close();
      }}
    >
      <Field
        aria-label={`Find a note for ${to}`}
        placeholder="Find a note"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && found[0]) add(found[0]);
        }}
      />
      {found.map((path) => (
        <button
          key={path}
          type="button"
          className="logs-reads-found"
          {...coloured(path)}
          onClick={() => add(path)}
        >
          <span className="logs-reads-found-name">{nameOf(path)}</span>
          <small className="logs-reads-found-where">{path.split("/").slice(1, -1).join("/")}</small>
        </button>
      ))}
    </fieldset>
  );
}

function Group({
  title,
  colour,
  children,
}: {
  title: string;
  colour?: string;
  children: ReactNode;
}) {
  return (
    <section
      className="logs-reads-group"
      aria-label={title}
      style={colour ? ({ "--group": colour } as CSSProperties) : undefined}
    >
      <h3 className="logs-reads-title">{title}</h3>
      {children}
    </section>
  );
}

export function ReadsFirst({
  reading,
  series,
  onSeries,
  onSession,
}: {
  reading: Reading | null;
  /** The series' name; "" while a new one has none. */
  series: string;
  onSeries: (key: string, there: boolean) => void;
  onSession: (path: string, there: boolean) => void;
}) {
  if (!reading) return <div />;
  const { always, list, last, own, words } = reading;
  const every = [
    ...always,
    ...(list ? [list] : []),
    ...reading.series,
    ...(last ? [last] : []),
    ...own,
  ];
  const place = (read: Read) => every.indexOf(read) + 1;
  const taken = new Set(every.map((r) => r.path));
  const left = reading.notes.filter((p) => !taken.has(p));
  const its = series || "this series";
  return (
    <Panel className="logs-index logs-reads" aria-label="What the AI reads first" order={2}>
      <div className="logs-index-head">What the AI reads first</div>
      <div className="logs-reads-list">
        {always.length > 0 && (
          <Group title="Always" colour="var(--mx-good)">
            <ol className="logs-reads-notes">
              {always.map((r) => (
                <Row key={r.key} n={place(r)} read={r} from="" />
              ))}
            </ol>
          </Group>
        )}
        <Group title={`Every session of ${its}`} colour={series ? tint(series).text : undefined}>
          <ol className="logs-reads-notes">
            {list && <Row n={place(list)} read={list} from="" />}
            {reading.series.map((r) => (
              <Row
                key={r.key}
                n={place(r)}
                read={r}
                from={its}
                onOut={() => onSeries(r.key, false)}
              />
            ))}
          </ol>
          <AddNote to={its} notes={left} onAdd={(p) => onSeries(p, true)} />
        </Group>
        {last && (
          <Group title="Last session" colour="var(--mx-accent-text)">
            <ol className="logs-reads-notes">
              <Row n={place(last)} read={last} from="" />
            </ol>
          </Group>
        )}
        <Group title="Only this session">
          <ol className="logs-reads-notes">
            {own.map((r) => (
              <Row
                key={r.key}
                n={place(r)}
                read={r}
                from="this session"
                onOut={() => onSession(r.key, false)}
              />
            ))}
          </ol>
          <AddNote to="this session" notes={left} onAdd={(p) => onSession(p, true)} />
        </Group>
      </div>
      <p className="logs-reads-sum">
        <b className="logs-reads-total">{words}</b> {words === 1 ? "word" : "words"} before your
        first prompt
      </p>
    </Panel>
  );
}
