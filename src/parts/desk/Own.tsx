import {
  nameOf,
  type OwnFile,
  type OwnFiles,
  Panel,
  type PartNotes,
  Pill,
  Segments,
  type Written,
} from "@myux/kit";
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from "react";
import { Editor, type Mode } from "./editor/Editor";
import { WroteBar, WroteMark, wroteWords } from "./Wrote";

// MY.UX'S OWN FILES in the Desk: its README and the rules it is built by, to read and learn
// from. They belong to the program, not to the home, so they stand behind MY.UX's own sign at
// the spine's foot and not among what an AI always reads: the home has an AGENTS.md of its own.
// What an update changed in them is marked as in the person's own files, until it is seen.

const WHAT: Record<string, string> = {
  "README.md": "what it is, and how to start it",
  "AGENTS.md": "the rules it is built by",
  "CLAUDE.md": "leads Claude Code to AGENTS",
};

/** MY.UX's own files; read again when the window comes to the front. Null until first read. */
export function useOwn(notes: PartNotes): {
  own: OwnFiles | null;
  seen: (names: string[]) => Promise<void>;
} {
  const [own, setOwn] = useState<OwnFiles | null>(null);
  const load = useCallback(async () => {
    const now = await notes.own.read();
    setOwn((had) => (JSON.stringify(had) === JSON.stringify(now) ? had : now));
  }, [notes]);
  useEffect(() => {
    void load();
    const again = () => void load();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [load]);
  const seen = useCallback(
    async (names: string[]) => {
      await notes.own.seen(names);
      await load();
    },
    [notes, load],
  );
  return { own, seen };
}

/** What changed in one of them, as the marks are drawn. */
function markedOf({ name, places, since }: OwnFile, version: string): Written | null {
  if (!places.length) return null;
  const why = since === version || since === null ? "since you last saw it" : `since ${since}`;
  return { path: name, made: null, places: places.map((p) => ({ ...p, why })) };
}

/** The three files, in a frame of their own. */
export function OwnList({
  own,
  current,
  onOpen,
}: {
  own: OwnFiles;
  current: string | null;
  onOpen: (name: string) => void;
}) {
  return (
    <>
      <section className="desk-own" aria-label="MY.UX's own files">
        <h2 className="desk-own-head">
          MY.UX's own files <small className="desk-own-version">{own.version}</small>
        </h2>
        {own.files.map((file) => {
          const wrote = markedOf(file, own.version);
          return (
            <button
              key={file.name}
              type="button"
              className="desk-own-row"
              aria-label={file.name}
              aria-current={current === file.name}
              title={wrote ? `${file.name} — ${wroteWords(wrote)}` : file.name}
              onClick={() => onOpen(file.name)}
            >
              <span className="desk-own-name">
                {nameOf(file.name)}
                <small className="desk-own-what">{WHAT[file.name]}</small>
              </span>
              {wrote && <WroteMark file={wrote} />}
            </button>
          );
        })}
      </section>
      <p className="desk-own-said">Your AI does not read these when it works in your home.</p>
    </>
  );
}

/** One of them, where a note stands: read, never written. */
export function OwnNote({
  own,
  file,
  mode,
  modes,
  page,
  pageStyle,
  size,
  onMode,
  onOpen,
  onSeen,
}: {
  own: OwnFiles;
  file: OwnFile;
  mode: Mode;
  modes: readonly { value: Mode; name: string }[];
  /** The page and the size of the words, as the person reads their notes. */
  page: string;
  pageStyle: CSSProperties | undefined;
  size: number;
  onMode: (mode: Mode) => void;
  onOpen: (name: string) => void;
  onSeen: (names: string[]) => void;
}) {
  const [cursor, setCursor] = useState({ line: 1, words: 0 });
  const [jump, setJump] = useState<{ line: number; key: number } | undefined>();
  const wrote = useMemo(() => markedOf(file, own.version), [file, own.version]);
  const context = useMemo(
    () => ({ path: file.name, notes: own.files.map((f) => f.name), imports: true, partly: true }),
    [file.name, own.files],
  );
  const waiting = own.files.filter((f) => f.places.length).map((f) => f.name);
  return (
    <Panel className="desk-note" order={1} aria-label="MY.UX's own file">
      <div className="desk-note-bar">
        <div className="desk-note-name">
          <h2 className="mx-title">{nameOf(file.name)}</h2>
          <span className="desk-path">MY.UX/{file.name}</span>
        </div>
        <div className="desk-note-views">
          <Pill tone="ai">Read only</Pill>
          <Segments label="How the file is shown" options={modes} value={mode} onChange={onMode} />
        </div>
      </div>
      {wrote && (
        <WroteBar
          file={wrote}
          text={file.text}
          line={cursor.line}
          files={waiting.length}
          own
          onShow={(line) => setJump({ line, key: Date.now() })}
          onAccept={(all) => onSeen(all ? waiting : [file.name])}
        />
      )}
      <div className={`desk-page ${page}`} style={pageStyle}>
        <Editor
          key={file.name}
          text={file.text}
          onText={() => undefined}
          mode={mode}
          context={context}
          onFollow={onOpen}
          onCursor={(line, words) => setCursor({ line, words })}
          jump={jump}
          size={size}
          wrote={wrote?.places}
          still
        />
      </div>
      <div className="desk-foot">
        <span className="desk-where">{`line ${cursor.line} · ${cursor.words} ${cursor.words === 1 ? "word" : "words"}`}</span>
      </div>
    </Panel>
  );
}
