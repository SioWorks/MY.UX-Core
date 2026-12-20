import type { EditorView } from "@codemirror/view";
import {
  Button,
  type Change,
  Field,
  type Hit,
  LOOK_LAID,
  type Moved,
  type NoteEntry,
  nameOf,
  Panel,
  type PartNotes,
  Pill,
  Segments,
  shortcutLabel,
  tokensNow,
  usePart,
  useShortcut,
  varsOf,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Editor, type Mode } from "./editor/Editor";
import { PAGES, type Page, SIZES, Toolbar } from "./editor/Toolbar";
import { Foundation, useFoundation } from "./Foundation";
import { LinksPanel } from "./LinksPanel";
import { brainStyle, NewBrain, Spine } from "./Spine";
import { changedSince, seenKey as keyOf, readSeen, type Seen } from "./seen";
import { Tree } from "./Tree";
import { REFUSED } from "./words";
import "./desk.css";

// THE DESK: the spine of brains — choose one, or make one; what is always read;
// search every brain; the brain's tree; a note written in the live view or its
// source, saved; its links. A change from
// outside — an AI, git — is taken in by itself; with typing unsaved, it waits
// for the person's choice.

type Open = {
  path: string;
  /** The fingerprint the screen is based on; null for a note that is gone from disk. */
  version: string | null;
  /** The text as last read or saved. */
  saved: string;
  /** The text on screen. */
  text: string;
  disk: "same" | "changed" | "gone";
};

const MODES = [
  { value: "live", name: "Live" },
  { value: "source", name: "Source" },
] as const;

/** How a note is shown, kept on this computer: live or source, its size, its page, the sides folded. */
const MODE_KEY = "myux.desk.mode";
const SIZE_KEY = "myux.desk.size";
const PAGE_KEY = "myux.desk.page";
const FOLD_KEY = "myux.desk.folded";
const ALWAYS_KEY = "myux.desk.always";

function kept<T>(key: string, otherwise: T, ok: (v: unknown) => boolean): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return ok(v) ? (v as T) : otherwise;
  } catch {
    return otherwise;
  }
}
const keep = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

const line = {
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const toward = (side: "left" | "right") => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={side === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} {...line} />
  </svg>
);
const looking = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" {...line} />
    <path d="m20 20-4.2-4.2" {...line} />
  </svg>
);
const NOTE_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 3h7l4 4v14H7z" {...line} />
    <path d="M14 3v4h4M12.5 11v6M9.5 14h6" {...line} />
  </svg>
);
const FOLDER_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" {...line} />
    <path d="M12 10.5v5M9.5 13h5" {...line} />
  </svg>
);

const brainOf = (path: string) => path.split("/")[1] ?? null;

export function DeskPage() {
  const { notes, home } = usePart();
  if (!notes) return <p role="alert">The Desk was not given the notes.</p>;
  return <Desk notes={notes} home={home.name} />;
}

function Desk({ notes, home }: { notes: PartNotes; home: string }) {
  const [brains, setBrains] = useState<string[]>([]);
  const [brain, setBrain] = useState<string | null>(null);
  const [entries, setEntries] = useState<NoteEntry[]>([]);
  const [all, setAll] = useState<string[]>([]);
  const [open, setOpen] = useState<Open | null>(null);
  const [said, setSaidState] = useState<{ text: string; good: boolean } | null>(null);
  const setSaid = useCallback(
    (text: string | null, good = false) => setSaidState(text === null ? null : { text, good }),
    [],
  );
  const seenKey = keyOf(home);
  const [seen, setSeen] = useState<Seen>(() => readSeen(seenKey));
  const keepSeen = useCallback(
    (change: (notes: Record<string, number>) => Record<string, number>) =>
      setSeen((s) => {
        const next = { since: s.since, notes: change({ ...s.notes }) };
        localStorage.setItem(seenKey, JSON.stringify(next));
        return next;
      }),
    [seenKey],
  );
  const markSeen = useCallback(
    (paths: string[]) =>
      keepSeen((n) => {
        for (const p of paths) n[p] = Date.now();
        return n;
      }),
    [keepSeen],
  );
  const [newNote, setNewNote] = useState("");
  /** A new note or folder being named, at the top of the brain. */
  const [making, setMaking] = useState<"note" | "folder" | null>(null);
  const [alwaysShown, setAlwaysShown] = useState(() =>
    kept(ALWAYS_KEY, true, (v) => typeof v === "boolean"),
  );
  const showAlways = (to: boolean) => {
    setAlwaysShown(to);
    keep(ALWAYS_KEY, to);
  };
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [mode, setMode] = useState<Mode>(() =>
    localStorage.getItem(MODE_KEY) === "source" ? "source" : "live",
  );
  const [cursor, setCursor] = useState({ line: 1, words: 0 });
  const [jump, setJump] = useState<{ line: number; key: number } | undefined>();
  const search = useRef<HTMLInputElement>(null);
  const [folded, setFolded] = useState(() =>
    kept(FOLD_KEY, { left: false, right: false }, (v) => typeof v === "object" && v !== null),
  );
  const fold = (side: "left" | "right", to?: boolean) =>
    setFolded((f) => {
      const next = { ...f, [side]: to ?? !f[side] };
      keep(FOLD_KEY, next);
      return next;
    });
  const [size, setSize] = useState(() =>
    kept(
      SIZE_KEY,
      SIZES.first,
      (v) => typeof v === "number" && v >= SIZES.least && v <= SIZES.most,
    ),
  );
  const [page, setPage] = useState<Page>(() =>
    kept<Page>(PAGE_KEY, "window", (v) => v === "window" || v === "paper" || v === "night"),
  );
  const [view, setView] = useState<EditorView | null>(null);
  // a page shown as paper or night takes the look's own light or dark, and follows it when it changes
  const [laid, setLaid] = useState(0);
  useEffect(() => {
    const again = () => setLaid((n) => n + 1);
    window.addEventListener(LOOK_LAID, again);
    return () => window.removeEventListener(LOOK_LAID, again);
  }, []);
  // the three pages as swatches: the look's own light and dark, and the window's, half of each
  const swatches = useMemo(() => {
    void laid;
    const light = tokensNow("light").card;
    const dark = tokensNow("dark").card;
    return {
      window: `linear-gradient(90deg, ${light} 50%, ${dark} 50%)`,
      paper: light,
      night: dark,
    } satisfies Record<Page, string>;
  }, [laid]);
  const pageStyle = useMemo(
    () => (page === "window" ? undefined : varsOf(tokensNow(page === "paper" ? "light" : "dark"))),
    [page, laid],
  );

  const openRef = useRef(open);
  openRef.current = open;
  const brainRef = useRef(brain);
  brainRef.current = brain;

  const loadBrains = useCallback(async () => {
    const r = await notes.brains.list();
    if (!r.ok) return;
    setBrains(r.value);
    setBrain((b) => (b && r.value.includes(b) ? b : (r.value[0] ?? null)));
  }, [notes]);

  const loadTree = useCallback(async () => {
    const current = brainRef.current;
    const everything = await notes.all();
    if (everything.ok) setAll(everything.value);
    if (!current) {
      setEntries([]);
      return;
    }
    const r = await notes.list(current);
    if (r.ok) setEntries(r.value);
  }, [notes]);

  useEffect(() => {
    void loadBrains();
  }, [loadBrains]);

  useEffect(() => {
    void brain;
    void loadTree();
  }, [brain, loadTree]);

  const readInto = useCallback(
    async (path: string, line?: number) => {
      const r = await notes.read(path);
      if (!r.ok) {
        setSaid(REFUSED[r.reason]);
        return;
      }
      const { text, version } = r.value;
      setOpen({ path, version, saved: text, text, disk: "same" });
      setJump(line ? { line, key: Date.now() } : undefined);
      markSeen([path]);
    },
    [notes, setSaid, markSeen],
  );

  // A change on disk: the tree follows; the open note takes it in, or waits.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function onDisk(change: Change) {
      const names = change.path.split("/");
      if (names.length === 2) void loadBrains();
      clearTimeout(timer);
      timer = setTimeout(loadTree, 150);
      const cur = openRef.current;
      if (!cur || change.path !== cur.path) return;
      if (!change.exists) {
        setOpen({ ...cur, disk: "gone", version: null });
        return;
      }
      const r = await notes.read(cur.path);
      if (!r.ok) return;
      const latest = openRef.current;
      if (!latest || latest.path !== cur.path || r.value.version === latest.version) return;
      if (r.value.text === latest.text) {
        setOpen({ ...latest, version: r.value.version, saved: r.value.text, disk: "same" });
        markSeen([latest.path]);
      } else if (latest.text === latest.saved) {
        setOpen({ ...latest, version: r.value.version, saved: r.value.text, text: r.value.text });
        markSeen([latest.path]);
      } else {
        setOpen({ ...latest, disk: "changed" });
      }
    }
    const stop = notes.onChange((change) => void onDisk(change));
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [notes, loadBrains, loadTree, markSeen]);

  // Search every brain, a moment after the typing stops.
  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(() => {
      void notes.search(query).then((r) => r.ok && setHits(r.value));
    }, 200);
    return () => clearTimeout(timer);
  }, [notes, query]);

  const save = useCallback(async () => {
    const cur = openRef.current;
    if (cur?.disk !== "same") return;
    const r = await notes.save(cur.path, cur.text, cur.version);
    if (r.ok) {
      setOpen((o) =>
        o?.path === cur.path ? { ...o, version: r.value.version, saved: cur.text } : o,
      );
      markSeen([cur.path]);
    } else if (r.reason === "changed") {
      setOpen((o) => (o?.path === cur.path ? { ...o, disk: "changed" } : o));
    } else {
      setSaid(REFUSED[r.reason]);
    }
  }, [notes, setSaid, markSeen]);

  useShortcut("mod+s", () => void save());
  useShortcut("mod+k", () => {
    if (folded.left) fold("left", false);
    requestAnimationFrame(() => search.current?.focus());
  });
  useShortcut("mod+[", () => fold("left"));
  useShortcut("mod+]", () => fold("right"));

  async function keepMine() {
    const cur = openRef.current;
    if (!cur) return;
    const disk = await notes.read(cur.path);
    const r = await notes.save(cur.path, cur.text, disk.ok ? disk.value.version : null);
    if (r.ok) {
      setOpen({ ...cur, version: r.value.version, saved: cur.text, disk: "same" });
      markSeen([cur.path]);
    } else {
      setSaid(REFUSED[r.reason]);
    }
  }

  /** Makes a brain and opens it; the refusal in words, or null. */
  async function makeBrain(name: string): Promise<string | null> {
    const r = await notes.brains.make(name);
    if (!r.ok) return REFUSED[r.reason];
    setSaid(null);
    await loadBrains();
    setBrain(r.value);
    if (folded.left) fold("left", false);
    return null;
  }

  /** Opens a brain from the spine; a folded side opens with it. */
  function pickBrain(next: string) {
    setSaid(null);
    setQuery("");
    setBrain(next);
    if (folded.left) fold("left", false);
  }

  async function makeNote() {
    const name = newNote.trim().replace(/\.md$/i, "");
    if (!name || !brain) return;
    if (open && open.text !== open.saved) {
      setSaid("Save first.");
      return;
    }
    const path = `brains/${brain}/${name}.md`;
    const r = await notes.save(path, "", null);
    if (!r.ok) {
      setSaid(REFUSED[r.reason]);
      return;
    }
    setNewNote("");
    setMaking(null);
    setSaid(null);
    await loadTree();
    await readInto(path);
  }

  async function makeFolder() {
    const name = newNote.trim();
    if (!name || !brain) return;
    const r = await notes.makeFolder(`brains/${brain}/${name}`);
    if (!r.ok) {
      setSaid(REFUSED[r.reason]);
      return;
    }
    setNewNote("");
    setMaking(null);
    setSaid(null);
    await loadTree();
  }

  /** Whether the tree may change things now: not while typing is unsaved. */
  function mayChange(): boolean {
    const cur = openRef.current;
    if (cur && cur.text !== cur.saved) {
      setSaid("Save first.");
      return false;
    }
    return true;
  }

  /** After a move: the dots, and the open note, follow; a note whose links were mended is read again. */
  function afterMove(from: string, done: Moved) {
    const map = (p: string) =>
      p === from ? done.path : p.startsWith(`${from}/`) ? done.path + p.slice(from.length) : p;
    keepSeen((n) => {
      const next: Record<string, number> = {};
      for (const [p, when] of Object.entries(n)) next[map(p)] = when;
      for (const p of done.notes) next[p] = Date.now();
      return next;
    });
    const cur = openRef.current;
    if (cur) {
      const now = map(cur.path);
      if (now !== cur.path || done.notes.includes(now)) void readInto(now);
    }
    void loadTree();
  }

  function afterBin(path: string) {
    const cur = openRef.current;
    if (cur && (cur.path === path || cur.path.startsWith(`${path}/`))) setOpen(null);
    void loadTree();
  }

  async function afterMade(path: string, kind: NoteEntry["kind"]) {
    await loadTree();
    if (kind === "note") await readInto(path);
  }

  const openPath = open?.path ?? null;
  const foundation = useFoundation(notes);
  const foundationPaths = useMemo(
    () => new Set((foundation.files ?? []).filter((f) => f.inside && f.there).map((f) => f.path)),
    [foundation.files],
  );
  const isMarked = useCallback(
    (entry: NoteEntry) => entry.path !== openPath && changedSince(entry, seen),
    [seen, openPath],
  );

  /** Opens a note — in another brain too — at a line, unless typing is unsaved. */
  function choose(path: string, line?: number) {
    if (open && open.path !== path && open.text !== open.saved) {
      setSaid("Save first.");
      return;
    }
    setSaid(null);
    const target = brainOf(path);
    if (target && target !== brain) setBrain(target);
    void readInto(path, line);
  }

  function pickMode(next: Mode) {
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  }

  const unsaved = open !== null && open.text !== open.saved;
  const isFoundation = open !== null && foundationPaths.has(open.path);
  const context = useMemo(
    () => ({ path: open?.path ?? "", notes: all, imports: isFoundation }),
    [open?.path, all, isFoundation],
  );
  const searching = query.trim().length >= 2;
  const dark = document.documentElement.dataset.mode === "dark";
  const counts = useMemo(() => {
    const n: Record<string, number> = {};
    for (const p of all) {
      const [top, b] = p.split("/");
      if (top === "brains" && b) n[b] = (n[b] ?? 0) + 1;
    }
    return n;
  }, [all]);
  const always = (foundation.files ?? []).filter((f) => f.inside && f.there).length;

  return (
    <div
      className="desk"
      style={{
        gridTemplateColumns: `${folded.left ? "68px" : "336px"} minmax(0, 1fr) ${folded.right ? "56px" : "300px"}`,
      }}
    >
      <Panel className={`desk-side${folded.left ? " folded" : ""}`}>
        <Spine
          brains={brains}
          brain={brain}
          counts={counts}
          always={always}
          alwaysShown={alwaysShown}
          folded={folded.left}
          dark={dark}
          onPick={pickBrain}
          onAlways={() => {
            if (folded.left) {
              fold("left", false);
              showAlways(true);
            } else showAlways(!alwaysShown);
          }}
          onFold={() => fold("left")}
          onMake={makeBrain}
        />
        {!folded.left && (
          <div className="desk-column">
            {brain ? (
              <div className="desk-column-head">
                <h2 className="desk-brain-name" style={brainStyle(brain, dark)}>
                  {brain}
                </h2>
                <span className="desk-column-tools">
                  <button
                    type="button"
                    className="desk-icon-button"
                    aria-label="New note"
                    title={`New note in ${brain}`}
                    aria-pressed={making === "note"}
                    onClick={() => setMaking("note")}
                  >
                    {NOTE_SIGN}
                  </button>
                  <button
                    type="button"
                    className="desk-icon-button"
                    aria-label="New folder"
                    title={`New folder in ${brain}`}
                    aria-pressed={making === "folder"}
                    onClick={() => setMaking("folder")}
                  >
                    {FOLDER_SIGN}
                  </button>
                </span>
              </div>
            ) : (
              <NewBrain onMake={makeBrain} />
            )}
            <label className="desk-search">
              {looking}
              <input
                ref={search}
                type="search"
                aria-label="Search the brains"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              />
              <span className="mx-keys">{shortcutLabel("mod+k")}</span>
            </label>
            {making && brain && !searching && (
              <form
                className="desk-new"
                onSubmit={(e) => {
                  e.preventDefault();
                  void (making === "note" ? makeNote() : makeFolder());
                }}
              >
                <Field
                  aria-label="Name of a new note or folder"
                  placeholder={making === "note" ? "The new note's name" : "The new folder's name"}
                  autoFocus
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    setMaking(null);
                    setNewNote("");
                  }}
                />
              </form>
            )}
            <div className="desk-column-body">
              <Foundation
                notes={notes}
                files={foundation.files}
                load={foundation.load}
                current={openPath}
                shown={alwaysShown}
                onShown={() => showAlways(!alwaysShown)}
                onOpen={(path) => choose(path)}
                say={(text) => setSaid(text)}
              />
              {searching ? (
                <ul className="desk-tree desk-hits" aria-label="Found">
                  {hits.map((hit) => (
                    <li key={`${hit.path}:${hit.line}`}>
                      <button
                        type="button"
                        className="desk-row"
                        onClick={() => choose(hit.path, hit.line || undefined)}
                      >
                        <span className="desk-hit-note">
                          {nameOf(hit.path)}
                          <small>{hit.line ? `line ${hit.line}` : "its name"}</small>
                        </span>
                        {hit.line > 0 && <span className="desk-hit-text">{hit.text}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                brain && (
                  <Tree
                    key={brain}
                    notes={notes}
                    brain={brain}
                    storeKey={`myux.desk.folders:${home}:${brain}`}
                    entries={entries}
                    current={openPath}
                    isMarked={isMarked}
                    mayChange={mayChange}
                    onOpen={(path) => choose(path)}
                    onMade={(path, kind) => void afterMade(path, kind)}
                    onMoved={afterMove}
                    onBinned={afterBin}
                    say={setSaid}
                  />
                )
              )}
            </div>
            {said && (
              <p role="status" className={`desk-said${said.good ? " good" : ""}`}>
                {said.text}
              </p>
            )}
          </div>
        )}
      </Panel>

      {open ? (
        <Panel className="desk-note" order={1} aria-label="Note">
          <div className="desk-note-bar">
            <div className="desk-note-name">
              <h2 className="mx-title">{nameOf(open.path)}</h2>
              <span className="desk-path">{open.path}</span>
            </div>
            <div className="desk-note-views">
              <fieldset className="desk-pages" aria-label="The page">
                {PAGES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className="desk-page-swatch"
                    aria-label={p.name}
                    title={`The page: ${p.name.toLowerCase()}`}
                    aria-pressed={page === p.value}
                    style={{ background: swatches[p.value] }}
                    onClick={() => {
                      setPage(p.value);
                      keep(PAGE_KEY, p.value);
                    }}
                  />
                ))}
              </fieldset>
              <Segments
                label="How the note is shown"
                options={MODES}
                value={mode}
                onChange={pickMode}
              />
            </div>
          </div>
          {open.disk === "changed" && (
            <div role="alert" className="desk-alert">
              <Pill tone="needs">changed on disk</Pill>
              <p>Changed on disk.</p>
              <Button main onClick={() => void readInto(open.path)}>
                Load the file
              </Button>
              <Button onClick={() => void keepMine()}>Keep mine</Button>
            </div>
          )}
          {open.disk === "gone" && (
            <div role="alert" className="desk-alert">
              <Pill tone="needs">gone</Pill>
              <p>Gone from disk.</p>
              <Button onClick={() => void keepMine()}>Keep mine</Button>
            </div>
          )}
          <Toolbar
            view={view}
            size={size}
            onSize={(s) => {
              setSize(s);
              keep(SIZE_KEY, s);
            }}
          />
          <div className={`desk-page ${page}`} style={pageStyle}>
            <Editor
              key={open.path}
              text={open.text}
              onText={(text) => setOpen((o) => (o ? { ...o, text } : o))}
              mode={mode}
              context={context}
              onFollow={(path) => choose(path)}
              onCursor={(line, words) => setCursor({ line, words })}
              jump={jump}
              onView={setView}
              size={size}
            />
          </div>
          <div className="desk-foot">
            <Button main disabled={!unsaved || open.disk !== "same"} onClick={() => void save()}>
              Save <span className="mx-keys">{shortcutLabel("mod+s")}</span>
            </Button>
            {unsaved ? <Pill tone="now">Not saved</Pill> : <Pill tone="good">Saved</Pill>}
            <span className="desk-where">
              line {cursor.line} · {cursor.words} {cursor.words === 1 ? "word" : "words"}
            </span>
          </div>
        </Panel>
      ) : (
        <div />
      )}

      {folded.right ? (
        <nav className="desk-strip" aria-label="The links, folded">
          <button
            type="button"
            className="desk-strip-button"
            aria-label="Show the links"
            title={`Show the links — ${shortcutLabel("mod+]")}`}
            onClick={() => fold("right", false)}
          >
            {toward("left")}
          </button>
        </nav>
      ) : open ? (
        <LinksPanel
          notes={notes}
          open={open.path}
          text={open.text}
          all={all}
          imports={isFoundation}
          onOpen={choose}
          onFold={() => fold("right", true)}
        />
      ) : (
        <div />
      )}
    </div>
  );
}
