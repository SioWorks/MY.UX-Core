import type { EditorView } from "@codemirror/view";
import {
  Button,
  type Change,
  Field,
  type FoundationFile,
  type Hit,
  LOOK_LAID,
  type Moved,
  type NoteEntry,
  nameOf,
  Panel,
  type PartNotes,
  Pill,
  REFUSED,
  Segments,
  shortcutLabel,
  tokensNow,
  useColoured,
  useColours,
  useNewest,
  useNoteAsked,
  useNotesAdded,
  usePart,
  useShortcut,
  varsOf,
  withoutImport,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionsMenu } from "./ActionsMenu";
import { ColourRows } from "./ColourRows";
import { DeleteBrain } from "./DeleteBrain";
import { Editor, type Mode } from "./editor/Editor";
import { PAGES, type Page, SIZES, Toolbar } from "./editor/Toolbar";
import { Foundation, useFoundation } from "./Foundation";
import { LinksPanel } from "./LinksPanel";
import { leave, leftIn, type Open } from "./left";
import { OwnList, OwnNote, useOwn } from "./Own";
import { brainStyle, NewBrain, Spine } from "./Spine";
import { changedSince, seenKey as keyOf, readSeen, type Seen } from "./seen";
import { Tree } from "./Tree";
import { useWritten, WroteBar } from "./Wrote";
import "./desk.css";

// THE DESK: the spine of brains — choose one, or make one; what is always read;
// search every brain; the brain's tree; a note written in the live view or its
// source, saved; its links. A change from
// outside — an AI, git — is taken in by itself; with typing unsaved, it waits
// for the person's choice. What other parts add stands in it: a way of their own to show
// certain notes, a block above a brain's tree, a page in the note's place — the Desk keeps
// the text, the saving and what changed on disk, whichever way a note is shown. Behind MY.UX's
// own sign on the spine stand MY.UX's own files, to read.

const MODES = [
  { value: "live", name: "Live" },
  { value: "source", name: "Source" },
] as const;
/** The way of the part that adds one, beside Live and Source. */
const OWN = "own";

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
const MORE_SIGN = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="6" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="18" cy="12" r="1.7" />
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
  return <Desk notes={notes} home={home.name} homeKey={home.key} />;
}

function Desk({ notes, home, homeKey }: { notes: PartNotes; home: string; homeKey: string }) {
  const [brains, setBrains] = useState<string[]>([]);
  const [brain, setBrain] = useState<string | null>(() => {
    const was = leftIn(homeKey)?.path;
    return was?.startsWith("brains/") ? brainOf(was) : null;
  });
  const [entries, setEntries] = useState<NoteEntry[]>([]);
  const [all, setAll] = useState<string[]>([]);
  // the note open, as it was left; the ref holds it as it is now, before the page is drawn anew
  const [open, showOpen] = useState<Open | null>(() => leftIn(homeKey));
  const openRef = useRef(open);
  const setOpen = useCallback(
    (next: Open | null | ((was: Open | null) => Open | null)) => {
      const now = typeof next === "function" ? next(openRef.current) : next;
      openRef.current = now;
      leave(homeKey, now);
      showOpen(now);
    },
    [homeKey],
  );
  const [said, setSaidState] = useState<{
    text: string;
    good: boolean;
    /** Takes back what was just done. */
    undo?: () => void;
  } | null>(null);
  const setSaid = useCallback(
    (text: string | null, good = false, undo?: () => void) =>
      setSaidState(text === null ? null : { text, good, undo }),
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
  /** What other parts add here; whether a note one of them shows is shown its way; the part whose page is open. */
  const added = useNotesAdded();
  const addedRef = useRef(added);
  addedRef.current = added;
  const [ownWay, setOwnWay] = useState(true);
  const [whereSaid, setWhereSaid] = useState("");
  const [paged, setPaged] = useState<string | null>(null);
  /** MY.UX's own files: whether they stand in the side, and the one open in the note's place; the note under it stands as it was. */
  const { own: myuxFiles, seen: ownSeen } = useOwn(notes);
  const [ownShown, setOwnShown] = useState(false);
  const [ownName, setOwnName] = useState<string | null>(null);
  const leaveOwn = useCallback(() => {
    setOwnShown(false);
    setOwnName(null);
  }, []);
  /** The brain whose actions are shown, and where; the one asked about before it is deleted. */
  const [brainMenu, setBrainMenu] = useState<{ brain: string; x: number; y: number } | null>(null);
  const closeBrainMenu = useCallback(() => setBrainMenu(null), []);
  /** The colours of files and folders; the file whose colours are being chosen where it is named outside the tree. */
  const colours = useColours();
  const coloured = useColoured();
  const [fileMenu, setFileMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  const closeFileMenu = useCallback(() => setFileMenu(null), []);
  const [deleting, setDeleting] = useState<string | null>(null);
  /** Where a brain's open folders are kept, on this computer. */
  const foldersKey = (name: string) => `myux.desk.folders:${home}:${name}`;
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

  const { written, load: loadWritten } = useWritten(notes);
  /** The text a save is writing now. */
  const savingRef = useRef<string | null>(null);
  const brainRef = useRef(brain);
  brainRef.current = brain;

  const loadBrains = useCallback(async () => {
    const r = await notes.brains.list();
    if (!r.ok) return;
    setBrains(r.value);
    setBrain((b) => (b && r.value.includes(b) ? b : (r.value[0] ?? null)));
  }, [notes]);

  // A coloured note gone from its place and there again under a new name — an AI gives a log its
  // title — keeps its colours; the engine looks once more before it moves them.
  const coloursRef = useRef(colours);
  coloursRef.current = colours;
  const followColours = useCallback((there: string[]) => {
    const known = new Set(there);
    for (const was of coloursRef.current.paths) {
      if (known.has(was) || !/\.md$/i.test(was)) continue;
      const now = there.find((p) => addedRef.current.some((a) => a.fits(was) && a.same?.(was, p)));
      if (now) void coloursRef.current.follow(was, now);
    }
  }, []);

  const newest = useNewest();
  const loadTree = useCallback(async () => {
    const current = brainRef.current;
    const now = await newest(async () => ({
      everything: await notes.all(),
      tree: current ? await notes.list(current) : null,
    }));
    if (!now) return;
    const { everything, tree } = now;
    if (everything.ok) {
      setAll(everything.value);
      followColours(everything.value);
    }
    if (!tree) setEntries([]);
    // another brain opened meanwhile has its own tree
    else if (tree.ok && brainRef.current === current) setEntries(tree.value);
  }, [notes, followColours, newest]);

  useEffect(() => {
    void loadBrains();
  }, [loadBrains]);

  useEffect(() => {
    void brain;
    void loadTree();
  }, [brain, loadTree]);

  /** Opens a note as it is on disk. Typing begun meanwhile is never read over, unless the person asked for the file. */
  const readInto = useCallback(
    async (path: string, line?: number, over = false) => {
      const r = await notes.read(path);
      if (!r.ok) {
        setSaid(REFUSED[r.reason]);
        return;
      }
      const held = openRef.current;
      if (!over && held && held.text !== held.saved) {
        setSaid("Save first.");
        return;
      }
      const { text, version } = r.value;
      if (openRef.current?.path !== path) setOwnWay(true);
      setOpen({ path, version, saved: text, text, disk: "same" });
      setJump(line ? { line, key: Date.now() } : undefined);
      setPaged(null);
      leaveOwn();
      markSeen([path]);
    },
    [notes, setSaid, setOpen, markSeen, leaveOwn],
  );

  /** The open note, moved: it goes along; typing unsaved stays, and waits when the file says something else by now. */
  const follow = useCallback(
    async (from: string, to: string): Promise<boolean> => {
      const r = await notes.read(to);
      const latest = openRef.current;
      if (!r.ok || latest?.path !== from) return false;
      const { text, version } = r.value;
      if (latest.text === latest.saved || latest.text === text) {
        setOpen({ path: to, version, saved: text, text, disk: "same" });
        markSeen([to]);
      } else if (version === latest.version) setOpen({ ...latest, path: to });
      else setOpen({ ...latest, path: to, disk: "changed" });
      return true;
    },
    [notes, setOpen, markSeen],
  );

  // A change on disk: the tree follows; the open note takes it in, or waits. Gone from its place
  // and there again under a new name — an AI gives a new log its title — it is followed.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const isSame = (was: string, now: string) =>
      addedRef.current.some((a) => a.fits(was) && a.same?.(was, now));
    async function renamed(path: string): Promise<string | undefined> {
      const r = await notes.list(path.split("/")[1] ?? "");
      return r.ok
        ? r.value.find((e) => e.kind === "note" && e.path !== path && isSame(path, e.path))?.path
        : undefined;
    }
    async function gone(path: string): Promise<void> {
      const to = await renamed(path);
      if (to && (await follow(path, to))) return;
      setOpen((o) => (o?.path === path ? { ...o, disk: "gone", version: null } : o));
    }
    async function onDisk(change: Change) {
      const names = change.path.split("/");
      if (names.length === 2) void loadBrains();
      clearTimeout(timer);
      timer = setTimeout(loadTree, 150);
      const cur = openRef.current;
      if (!cur) return;
      if (change.path !== cur.path) {
        if (cur.disk === "gone" && change.exists && isSame(cur.path, change.path))
          await follow(cur.path, change.path);
        return;
      }
      if (!change.exists) {
        await gone(cur.path);
        return;
      }
      const r = await notes.read(cur.path);
      const latest = openRef.current;
      if (!latest || latest.path !== cur.path) return;
      if (!r.ok) {
        if (r.reason === "missing") await gone(cur.path);
        return;
      }
      if (r.value.version === latest.version) return;
      if (r.value.text === savingRef.current) {
        // the Desk's own save, heard of before its answer: what was typed since is not saved yet
        setOpen({ ...latest, version: r.value.version, saved: r.value.text, disk: "same" });
      } else if (r.value.text === latest.text) {
        setOpen({ ...latest, version: r.value.version, saved: r.value.text, disk: "same" });
        markSeen([latest.path]);
      } else if (latest.text === latest.saved) {
        const { version, text } = r.value;
        setOpen({ ...latest, version, saved: text, text, disk: "same" });
        markSeen([latest.path]);
      } else {
        setOpen({ ...latest, disk: "changed" });
      }
    }
    const stop = notes.onChange((change) => void onDisk(change));
    // a note left open: what became of it on disk meanwhile
    const left = openRef.current;
    if (left) void onDisk({ path: left.path, exists: true });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [notes, loadBrains, loadTree, setOpen, markSeen, follow]);

  // Search every brain, a moment after the typing stops.
  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    let on = true;
    const timer = setTimeout(() => {
      void notes.search(query).then((r) => on && r.ok && setHits(r.value));
    }, 200);
    return () => {
      on = false; // an answer that comes after a later question is let go
      clearTimeout(timer);
    };
  }, [notes, query]);

  const save = useCallback(async () => {
    const cur = openRef.current;
    // pressed again while it saves: the button says what is still to be saved
    if (cur?.disk !== "same" || savingRef.current !== null) return;
    savingRef.current = cur.text;
    const r = await notes.save(cur.path, cur.text, cur.version).finally(() => {
      savingRef.current = null;
    });
    if (r.ok) {
      setOpen((o) =>
        o?.path === cur.path ? { ...o, version: r.value.version, saved: cur.text } : o,
      );
      markSeen([cur.path]);
      void loadWritten();
    } else if (r.reason === "changed") {
      setOpen((o) => (o?.path === cur.path ? { ...o, disk: "changed" } : o));
    } else {
      setSaid(REFUSED[r.reason]);
    }
  }, [notes, setSaid, setOpen, markSeen, loadWritten]);

  useShortcut("mod+s", () => {
    if (ownName === null) void save();
  });
  useShortcut("mod+k", () => {
    leaveOwn();
    if (folded.left) fold("left", false);
    requestAnimationFrame(() => search.current?.focus());
  });
  useShortcut("mod+[", () => fold("left"));
  useShortcut("mod+]", () => fold("right"));

  async function keepMine() {
    const cur = openRef.current;
    if (!cur) return;
    const disk = await notes.read(cur.path);
    const based = disk.ok ? disk.value.version : null;
    let r = await notes.save(cur.path, cur.text, based);
    if (!r.ok && r.reason === "missing") {
      await makeWay(cur.path);
      r = await notes.save(cur.path, cur.text, based);
    }
    if (r.ok) {
      setOpen((o) =>
        o?.path === cur.path
          ? { ...o, version: r.value.version, saved: cur.text, disk: "same" }
          : o,
      );
      markSeen([cur.path]);
    } else {
      setSaid(REFUSED[r.reason]);
    }
  }

  /** Makes the folders over a note again, its brain first: they went with it. Those still there stay as they are. */
  async function makeWay(path: string) {
    const [top, name, ...folders] = path.split("/").slice(0, -1);
    if (top !== "brains" || !name) return;
    await notes.brains.make(name);
    let at = `brains/${name}`;
    for (const folder of folders) {
      at += `/${folder}`;
      await notes.makeFolder(at);
    }
  }

  /** Makes a brain and opens it; the refusal in words, or null. */
  async function makeBrain(name: string): Promise<string | null> {
    const r = await notes.brains.make(name);
    if (!r.ok) return REFUSED[r.reason];
    setSaid(null);
    leaveOwn();
    await loadBrains();
    setBrain(r.value);
    if (folded.left) fold("left", false);
    return null;
  }

  /** Takes the line that asks for a missing file out of the file of the foundation that holds it; it can be undone. */
  async function forget(file: FoundationFile) {
    const holder = file.by;
    if (!holder) return;
    const cur = openRef.current;
    if (cur?.path === holder && !mayChange()) return;
    const write = async (text: string, version: string, why?: string) => {
      const saved = await notes.save(holder, text, version, why);
      if (!saved.ok) {
        setSaid(REFUSED[saved.reason]);
        return null;
      }
      markSeen([holder]);
      void loadWritten();
      return saved.value.version;
    };
    const read = await notes.read(holder);
    if (!read.ok) {
      setSaid(REFUSED[read.reason]);
      return;
    }
    const { text, version } = read.value;
    const gone = `${nameOf(file.path)} asked for no more`;
    const now = await write(withoutImport(text, holder, file.path), version, gone);
    if (!now) return;
    setSaid(`${nameOf(holder)}.md no longer asks for ${nameOf(file.path)}.md.`, true, () => {
      void write(text, now).then((back) => back && setSaid(null));
    });
  }

  /** Accepts what MY.UX wrote into the open file, or into every file: the marks go, the files stay as they are. */
  async function accept(paths: string[]) {
    const r = await notes.accept(paths);
    if (!r.ok) {
      setSaid(REFUSED[r.reason]);
      return;
    }
    markSeen(paths);
    await loadWritten();
  }

  /** Puts a brain in the system's bin; a note open from it closes with it. */
  async function deleteBrain(name: string) {
    setDeleting(null);
    if (!mayChange()) return;
    const r = await notes.brains.trash(name);
    if (!r.ok) {
      setSaid(REFUSED[r.reason]);
      return;
    }
    if (openRef.current?.path.startsWith(`brains/${name}/`)) setOpen(null);
    setPaged(null);
    localStorage.removeItem(foldersKey(name));
    await loadBrains(); // another brain is opened, and its tree with it
    setSaid(`“${name}” is in the bin.`, true);
  }

  /** Opens a brain from the spine; a folded side opens with it. */
  function pickBrain(next: string) {
    setSaid(null);
    setDeleting(null);
    setQuery("");
    setBrain(next);
    setPaged(null);
    leaveOwn();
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
      if (now !== cur.path || done.notes.includes(now)) void follow(cur.path, now);
    }
    void loadTree();
    void loadWritten();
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
    const open = openRef.current;
    if (open && open.path !== path && open.text !== open.saved) {
      setSaid("Save first.");
      return;
    }
    setSaid(null);
    const target = path.startsWith("brains/") ? brainOf(path) : null;
    if (target && target !== brain) setBrain(target);
    if (open && open.path === path && open.text !== open.saved) {
      // the note already open, with typing unsaved: shown, never read over it
      setJump(line ? { line, key: Date.now() } : undefined);
      setPaged(null);
      leaveOwn();
      return;
    }
    void readInto(path, line);
  }
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  // A note another part asked the Desk to show — the logs' "Open in the Desk": opened, in its brain, at its line.
  const asked = useNoteAsked();
  useEffect(() => {
    if (asked) chooseRef.current(asked.path, asked.line);
  }, [asked]);

  function pickOwnMode(next: Mode) {
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  }
  function pickMode(next: Mode | typeof OWN) {
    setOwnWay(next === OWN);
    if (next !== OWN) pickOwnMode(next);
  }

  // the part that shows the open note its own way, and the one whose page stands in the note's place
  const own = open ? added.find((a) => a.fits(open.path)) : undefined;
  const shownOwn = ownWay ? own : undefined;
  const pageOf = added.find((a) => a.id === paged && a.Page);
  const rowOf = useCallback(
    (path: string) => {
      const Row = added.find((a) => a.fits(path))?.Row;
      return Row && <Row path={path} />;
    },
    [added],
  );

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
  const wroteBrains = useMemo(
    () =>
      new Set([...written.keys()].map((p) => (p.startsWith("brains/") ? (brainOf(p) ?? "") : ""))),
    [written],
  );
  const wrote = open ? written.get(open.path) : undefined;
  const ownFile = myuxFiles?.files.find((f) => f.name === ownName);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a right-click on a file anywhere on the Desk; in the tree the row's ⋯ gives the keys the same
    <div
      className="desk"
      style={{
        gridTemplateColumns: `${folded.left ? "68px" : "336px"} minmax(0, 1fr) ${ownFile ? "" : folded.right ? "56px" : "300px"}`,
      }}
      onContextMenu={(e) => {
        const file = (e.target as Element).closest<HTMLElement>("[data-file]")?.dataset.file;
        if (!file) return;
        e.preventDefault();
        setFileMenu({ path: file, x: e.clientX, y: e.clientY });
      }}
    >
      <Panel className={`desk-side${folded.left ? " folded" : ""}`}>
        <Spine
          brains={brains}
          brain={brain}
          counts={counts}
          wrote={wroteBrains}
          always={always}
          alwaysShown={alwaysShown}
          folded={folded.left}
          dark={dark}
          own={
            myuxFiles?.files.length
              ? {
                  shown: ownShown,
                  changed: myuxFiles.files.filter((f) => f.places.length).length,
                }
              : null
          }
          onPick={pickBrain}
          onActions={(b, at) => setBrainMenu({ brain: b, ...at })}
          onAlways={() => {
            if (folded.left) fold("left", false);
            showAlways(folded.left || ownShown || !alwaysShown);
            leaveOwn();
          }}
          onOwn={() => {
            if (ownShown && !folded.left) leaveOwn();
            else setOwnShown(true);
            if (folded.left) fold("left", false);
          }}
          onFold={() => fold("left")}
          onMake={makeBrain}
        />
        {!folded.left && ownShown && myuxFiles && (
          <div className="desk-column">
            <OwnList own={myuxFiles} current={ownName} onOpen={setOwnName} />
          </div>
        )}
        {!folded.left && !(ownShown && myuxFiles) && (
          <div className="desk-column">
            <Foundation
              notes={notes}
              files={foundation.files}
              load={foundation.load}
              current={openPath}
              written={written}
              shown={alwaysShown}
              onShown={() => showAlways(!alwaysShown)}
              onOpen={(path) => choose(path)}
              onForget={(file) => void forget(file)}
              say={(text) => setSaid(text)}
            />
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
                  <button
                    type="button"
                    className="desk-icon-button"
                    aria-label={`Actions for the brain ${brain}`}
                    title={`More for ${brain}`}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setBrainMenu({ brain, x: r.left, y: r.bottom + 4 });
                    }}
                  >
                    {MORE_SIGN}
                  </button>
                </span>
              </div>
            ) : (
              <NewBrain onMake={makeBrain} />
            )}
            {deleting && deleting === brain && (
              <DeleteBrain
                notes={notes}
                brain={deleting}
                always={foundation.files ?? []}
                onRefused={(reason) => {
                  setDeleting(null);
                  setSaid(REFUSED[reason]);
                }}
                onDelete={() => void deleteBrain(deleting)}
                onKeep={() => setDeleting(null)}
              />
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
              {brain &&
                !searching &&
                added.map(
                  ({ id, Block }) =>
                    Block && (
                      <Block
                        key={id}
                        brain={brain}
                        open={openPath}
                        page={paged === id}
                        onOpen={(path) => choose(path)}
                        onPage={() => mayChange() && setPaged(id)}
                      />
                    ),
                )}
              {searching ? (
                <ul className="desk-tree desk-hits" aria-label="Found">
                  {hits.map((hit) => (
                    <li key={`${hit.path}:${hit.line}`}>
                      <button
                        type="button"
                        className="desk-row"
                        {...coloured(hit.path)}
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
                    storeKey={foldersKey(brain)}
                    entries={entries}
                    current={openPath}
                    isMarked={isMarked}
                    written={written}
                    rowOf={rowOf}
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
                {said.undo && (
                  <button type="button" className="desk-said-undo" onClick={said.undo}>
                    Undo
                  </button>
                )}
              </p>
            )}
          </div>
        )}
      </Panel>

      {ownFile && myuxFiles ? (
        <OwnNote
          own={myuxFiles}
          file={ownFile}
          mode={mode}
          modes={MODES}
          page={page}
          pageStyle={pageStyle}
          size={size}
          onMode={pickOwnMode}
          onOpen={setOwnName}
          onSeen={(names) => void ownSeen(names)}
        />
      ) : pageOf?.Page ? (
        <pageOf.Page onOpen={(path) => choose(path)} onClose={() => setPaged(null)} />
      ) : open ? (
        <Panel className="desk-note" order={1} aria-label="Note">
          <div className="desk-note-bar">
            {shownOwn?.Head ? (
              <shownOwn.Head path={open.path} text={open.text} />
            ) : (
              <div className="desk-note-name">
                <h2 className="mx-title" {...coloured(open.path)}>
                  {nameOf(open.path)}
                </h2>
                <span className="desk-path">{open.path}</span>
              </div>
            )}
            <div className="desk-note-views">
              {!shownOwn && (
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
              )}
              <Segments
                label="How the note is shown"
                options={own ? [{ value: OWN, name: own.name }, ...MODES] : MODES}
                value={shownOwn ? OWN : mode}
                onChange={pickMode}
              />
            </div>
          </div>
          {wrote && (
            <WroteBar
              file={wrote}
              text={open.text}
              line={shownOwn ? 0 : cursor.line}
              files={written.size}
              onShow={(line) => {
                if (shownOwn) pickMode(mode); // the marks stand in the text itself
                setJump({ line, key: Date.now() });
              }}
              onAccept={(all) => void accept(all ? [...written.keys()] : [open.path])}
            />
          )}
          {open.disk === "changed" && (
            <div role="alert" className="desk-alert">
              <Pill tone="needs">changed on disk</Pill>
              <p>Changed on disk.</p>
              <Button main onClick={() => void readInto(open.path, undefined, true)}>
                Load the file
              </Button>
              <Button onClick={() => void keepMine()}>Keep mine</Button>
            </div>
          )}
          {open.disk === "gone" && (
            <div role="alert" className="desk-alert">
              <Pill tone="needs">gone</Pill>
              <p>Gone from disk.</p>
              <Button main onClick={() => void keepMine()}>
                Keep mine
              </Button>
              <Button
                onClick={() => {
                  setSaid(null);
                  setOpen(null);
                }}
              >
                Let it go
              </Button>
            </div>
          )}
          {shownOwn ? (
            <shownOwn.View
              key={open.path}
              path={open.path}
              text={open.text}
              jump={jump}
              onText={(text) => setOpen((o) => (o ? { ...o, text } : o))}
              onWhere={setWhereSaid}
            />
          ) : (
            <>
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
                  wrote={wrote?.places}
                />
              </div>
            </>
          )}
          <div className="desk-foot">
            <Button main disabled={!unsaved || open.disk !== "same"} onClick={() => void save()}>
              Save <span className="mx-keys">{shortcutLabel("mod+s")}</span>
            </Button>
            {unsaved ? <Pill tone="now">Not saved</Pill> : <Pill tone="good">Saved</Pill>}
            <span className="desk-where">
              {shownOwn
                ? whereSaid
                : `line ${cursor.line} · ${cursor.words} ${cursor.words === 1 ? "word" : "words"}`}
            </span>
          </div>
        </Panel>
      ) : (
        <div />
      )}

      {ownFile ? null : folded.right ? (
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
      ) : pageOf ? (
        pageOf.PageSide ? (
          <pageOf.PageSide />
        ) : (
          <div />
        )
      ) : open ? (
        <div className={own?.Side ? "desk-right with" : "desk-right"}>
          {own?.Side && <own.Side path={open.path} text={open.text} />}
          <LinksPanel
            notes={notes}
            open={open.path}
            text={open.text}
            all={all}
            imports={isFoundation}
            onOpen={choose}
            onFold={() => fold("right", true)}
          />
        </div>
      ) : (
        <div />
      )}
      {brainMenu && (
        <ActionsMenu
          of={`the brain ${brainMenu.brain}`}
          at={brainMenu}
          items={[{ act: "delete", name: "Delete brain…" }]}
          close={closeBrainMenu}
          act={() => {
            pickBrain(brainMenu.brain);
            setDeleting(brainMenu.brain);
            setBrainMenu(null);
          }}
        />
      )}
      {fileMenu && (
        <ActionsMenu of={nameOf(fileMenu.path)} at={fileMenu} close={closeFileMenu}>
          <ColourRows path={fileMenu.path} say={setSaid} />
        </ActionsMenu>
      )}
    </div>
  );
}
