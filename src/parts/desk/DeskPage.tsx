import type { EditorView } from "@codemirror/view";
import {
  changedIn,
  Field,
  type FoundationFile,
  Menu,
  type Moved,
  type NoteEntry,
  nameOf,
  Panel,
  type PartContext,
  type PartNotes,
  REFUSED,
  shortcutLabel,
  toldLines,
  useAsked,
  useNoteAsked,
  useNotesAdded,
  useOrder,
  usePart,
  useShortcut,
  type Written,
  type WrittenPlace,
  withoutImport,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrainHead, type Making } from "./BrainHead";
import { ColourRows } from "./ColourRows";
import { useCorrecting } from "./Correcting";
import { DeleteBrain } from "./DeleteBrain";
import type { Mode } from "./editor/Editor";
import { Found, SearchField, useSearch } from "./Found";
import { Foundation, useFoundation } from "./Foundation";
import { LinksPanel } from "./LinksPanel";
import { MODES, NoteCard, OWN } from "./NoteCard";
import { OwnList, OwnNote, useOwn } from "./Own";
import {
  foldersKeyOf,
  forgetFolders,
  openFolders,
  placeIn,
  reveal,
  useFoldersOpen,
  useScrolled,
} from "./place";
import { NewBrain, Spine } from "./Spine";
import { changedSince, useSeen } from "./seen";
import { toward } from "./signs";
import { useSteady } from "./steady";
import { Tree } from "./Tree";
import { brainOf, useBrains } from "./useBrains";
import { opened, useOpenNote } from "./useOpenNote";
import { useShownAs } from "./useShownAs";
import { useWritten } from "./Wrote";
import "./desk.css";

// THE DESK: the spine of brains — choose one, or make one; what is always read;
// search every brain; the brain's tree; a note written in the live view or its
// source, saved; its links. A change from
// outside — an AI, git — is taken in by itself; with typing unsaved, it waits
// for the person's choice. What other parts add stands in it: a way of their own to show
// certain notes, a block above a brain's tree, a page in the note's place — the Desk keeps
// the text, the saving and what changed on disk, whichever way a note is shown. Behind MY.UX's
// own sign on the spine stand MY.UX's own files, to read.

/** Whether a place is one MY.UX wrote by itself: that is marked already, until it is accepted. */
const isOwn = (place: WrittenPlace, wrote: Written | undefined) =>
  Boolean(
    wrote?.places.some(
      (own) =>
        own.put.join("\n") === place.put.join("\n") && own.was.join("\n") === place.was.join("\n"),
    ),
  );

export function DeskPage() {
  const { notes, home } = usePart();
  if (!notes) return <p role="alert">The Desk was not given the notes.</p>;
  return <Desk notes={notes} home={home} />;
}

function Desk({ notes, home }: { notes: PartNotes; home: PartContext["home"] }) {
  const homeKey = home.key;
  const { brains, brain, setBrain, entries, listed, all, counts, loadBrains, loadTree } = useBrains(
    notes,
    homeKey,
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
  const { seen, keepSeen, markSeen } = useSeen(home);
  const [newNote, setNewNote] = useState("");
  /** A new note or folder being named, at the top of the brain. */
  const [making, setMaking] = useState<Making>(null);
  const as = useShownAs();
  const { folded, fold, mode } = as;
  const search = useSearch(notes);
  const { setQuery, searching } = search;
  const field = useRef<HTMLInputElement>(null);
  const [jump, setJump] = useState<{ line: number; key: number } | undefined>();
  const [view, setView] = useState<EditorView | null>(null);
  /** What other parts add here; whether a note one of them shows is shown its way; the part whose page is open. */
  const added = useNotesAdded();
  const [ownWay, setOwnWay] = useState(true);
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
  /** The order given to what is in a folder. */
  const order = useOrder();
  /** The file whose colours are being chosen where it is named outside the tree. */
  const [fileMenu, setFileMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  const closeFileMenu = useCallback(() => setFileMenu(null), []);
  const [deleting, setDeleting] = useState<string | null>(null);
  /** Where a brain's open folders are kept, on this computer. */
  const foldersKey = useCallback((name: string) => foldersKeyOf(home, name), [home]);
  const foldersNow = useFoldersOpen(foldersKey(brain ?? ""));
  /** Of the brain that is shown: one opened meanwhile keeps its own. */
  const keepFolders = useCallback(
    (next: ReadonlySet<string>) => openFolders(foldersKey(brain ?? ""), next),
    [foldersKey, brain],
  );
  const { written, load: loadWritten } = useWritten(notes);
  const note = useOpenNote({
    notes,
    homeKey,
    say: setSaid,
    markSeen,
    onRead: (another, line) => {
      if (another) setOwnWay(true);
      setJump(line ? { line, key: Date.now() } : undefined);
      setPaged(null);
      leaveOwn();
    },
    onSaved: () => void loadWritten(),
  });
  const { open, openRef, setOpen, readInto, follow, mayChange } = note;
  /** Correct, for words of the note; asked for by a right-click. */
  const correcting = useCorrecting(view, open?.path ?? null);

  useShortcut("mod+s", () => {
    if (ownName === null) void note.save();
  });
  useShortcut("mod+k", () => {
    leaveOwn();
    if (folded.left) fold("left", false);
    requestAnimationFrame(() => field.current?.focus());
  });
  useShortcut("mod+[", () => fold("left"));
  useShortcut("mod+]", () => fold("right"));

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
      void sawOwn([holder]);
      void loadWritten();
      return saved.value.version;
    };
    const read = await notes.read(holder);
    if (!read.ok) {
      setSaid(REFUSED[read.reason]);
      return;
    }
    const { text, version } = read.value;
    const gone = `${nameOf(file.path)} is no longer pulled in`;
    const now = await write(withoutImport(text, holder, file.path), version, gone);
    if (!now) return;
    setSaid(`${nameOf(holder)}.md no longer pulls in  ${nameOf(file.path)}.md.`, true, () => {
      void write(text, now).then((back) => back && setSaid(null));
    });
  }

  /** Notes MY.UX wrote in are seen as they stand; one that somebody else changed too, and nobody opened since, keeps its dot. */
  async function sawOwn(paths: string[]) {
    const r = await notes.differs(paths);
    const theirs = (r.ok ? r.value : []).filter((d) => d.made || d.changed.length);
    markSeen(paths.filter((p) => !theirs.some((d) => d.path === p)));
  }

  /** Accepts what MY.UX wrote into the open file, or into every file: the marks go, the files stay as they are. */
  async function accept(paths: string[]) {
    const r = await notes.accept(paths);
    if (!r.ok) {
      setSaid(REFUSED[r.reason]);
      return;
    }
    await sawOwn(paths);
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
    forgetFolders(foldersKey(name));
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

  /** After a move: the dots, and the open note, follow; a note whose links were mended is read again. */
  function afterMove(from: string, done: Moved) {
    const map = (p: string) =>
      p === from ? done.path : p.startsWith(`${from}/`) ? done.path + p.slice(from.length) : p;
    keepSeen((n) => {
      const next: Record<string, number> = {};
      for (const [p, when] of Object.entries(n)) next[map(p)] = when;
      return next;
    });
    if (done.notes.length) void sawOwn(done.notes);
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
  /** The folders over a note open with it: when it is opened, not each time the Desk is. */
  const show = useCallback(
    (path: string) => {
      const of = path.startsWith("brains/") ? brainOf(path) : null;
      if (of) reveal(foldersKey(of), `brains/${of}`, path);
    },
    [foldersKey],
  );
  const shownPath = useRef(openPath);
  useEffect(() => {
    if (openPath && openPath !== shownPath.current) show(openPath);
    shownPath.current = openPath;
  }, [openPath, show]);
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
    show(path);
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
  // for the lists beside the note, which stand still while it is written
  const onChoose = useSteady(choose);
  const onMade = useSteady((path: string, kind: NoteEntry["kind"]) => void afterMade(path, kind));
  const onMoved = useSteady(afterMove);
  const onBinned = useSteady(afterBin);

  // A note another part asked the Desk to show — the logs' "Open in the Desk": opened, in its brain, at its line.
  const asked = useNoteAsked();
  useEffect(() => {
    if (!asked) return;
    if ("path" in asked) chooseRef.current(asked.path, asked.line);
    else goToRef.current(`page:${asked.page}/${asked.brain}`);
  }, [asked]);

  // A place asked for by the Desk's menu or its tile: a brain, a note, a line in one, a new note, the page another part adds.
  const goTo = (place: string) => {
    const cut = place.indexOf(":");
    const [what, name] = [place.slice(0, cut), place.slice(cut + 1)];
    if (what === "brain") pickBrain(name);
    if (what === "note") choose(name);
    // a line of a note: "line:12:brains/…"
    if (what === "line") choose(name.slice(name.indexOf(":") + 1), Number.parseInt(name, 10));
    if (what === "new") {
      leaveOwn();
      setQuery("");
      setPaged(null);
      if (folded.left) fold("left", false);
      setMaking("note");
    }
    if (what === "page" && mayChange()) {
      const [id = "", in_ = ""] = name.split("/");
      pickBrain(in_);
      setPaged(id);
    }
  };
  const goToRef = useRef(goTo);
  goToRef.current = goTo;
  const placeAsked = useAsked();
  useEffect(() => {
    if (placeAsked) goToRef.current(placeAsked.place);
  }, [placeAsked]);

  // At a start of MY.UX the note that was open is opened again, unless one is asked for or it is gone.
  const askedFirst = useRef(
    (asked !== null && "path" in asked) || /^(?:note|line):/.test(placeAsked?.place ?? ""),
  );
  useEffect(() => {
    const { note } = placeIn(homeKey);
    if (openRef.current || askedFirst.current || !note) return;
    void notes.look(note).then((r) => {
      if (!r.ok || openRef.current) return;
      shownPath.current = note;
      setOpen(opened(r.value));
      markSeen([note]);
    });
  }, [notes, homeKey, setOpen, markSeen]);

  function pickMode(next: Mode | typeof OWN) {
    setOwnWay(next === OWN);
    if (next !== OWN) as.pickMode(next);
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

  const isFoundation = open !== null && foundationPaths.has(open.path);
  const context = useMemo(
    () => ({ path: open?.path ?? "", notes: all, imports: isFoundation }),
    [open?.path, all, isFoundation],
  );
  const list = useScrolled(homeKey, brain, listed === brain && !searching);
  /** The brain's folders; closed all together by one press, opened all together by the next. */
  const folders = useMemo(
    () => entries.filter((e) => e.kind === "folder").map((e) => e.path),
    [entries],
  );
  const dark = document.documentElement.dataset.mode === "dark";
  const always = (foundation.files ?? []).filter((f) => f.inside && f.there).length;
  const wroteBrains = useMemo(
    () =>
      new Set([...written.keys()].map((p) => (p.startsWith("brains/") ? (brainOf(p) ?? "") : ""))),
    [written],
  );
  const wrote = open ? written.get(open.path) : undefined;
  /** What changed from outside, without what MY.UX marks as its own; told as the way it is shown tells it. */
  const changed = useMemo(
    () => (open?.changed?.places ?? []).filter((p) => !isOwn(p, wrote)),
    [open?.changed, wrote],
  );
  const told = useMemo(() => {
    const places = changedIn(open?.saved ?? "", changed);
    return shownOwn?.told?.(open?.saved ?? "", places) ?? toldLines(places);
  }, [open?.saved, changed, shownOwn]);
  const ownFile = myuxFiles?.files.find((f) => f.name === ownName);
  /** What the Desk says: in the side, or under the note while the side is folded. */
  const saying = said && (
    <p role="status" className={`desk-said${said.good ? " good" : ""}`}>
      {said.text}
      {said.undo && (
        <button type="button" className="desk-said-undo" onClick={said.undo}>
          Undo
        </button>
      )}
    </p>
  );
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
          alwaysShown={as.alwaysShown}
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
            as.showAlways(folded.left || ownShown || !as.alwaysShown);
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
            {saying}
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
              shown={as.alwaysShown}
              onShown={() => as.showAlways(!as.alwaysShown)}
              onOpen={(path) => choose(path)}
              onForget={(file) => void forget(file)}
              say={(text) => setSaid(text)}
            />
            {brain ? (
              <BrainHead
                brain={brain}
                dark={dark}
                making={making}
                onMake={setMaking}
                folders={folders}
                opened={foldersNow}
                onFolders={keepFolders}
                onMore={(at) => setBrainMenu({ brain, ...at })}
              />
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
            <SearchField of={search} field={field} />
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
            <div className="desk-column-body" ref={list}>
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
                <Found hits={search.hits} onOpen={choose} />
              ) : (
                brain && (
                  <Tree
                    key={brain}
                    notes={notes}
                    brain={brain}
                    opened={foldersNow}
                    onOpened={keepFolders}
                    entries={entries}
                    current={openPath}
                    isMarked={isMarked}
                    written={written}
                    rowOf={rowOf}
                    mayChange={mayChange}
                    onOpen={onChoose}
                    onMade={onMade}
                    onMoved={onMoved}
                    onBinned={onBinned}
                    say={setSaid}
                  />
                )
              )}
            </div>
            {saying}
          </div>
        )}
      </Panel>

      {ownFile && myuxFiles ? (
        <OwnNote
          own={myuxFiles}
          file={ownFile}
          mode={mode}
          modes={MODES}
          page={as.page}
          pageStyle={as.pageStyle}
          size={as.size}
          onMode={as.pickMode}
          onOpen={setOwnName}
          onSeen={(names) => void ownSeen(names)}
        />
      ) : pageOf?.Page ? (
        <pageOf.Page onOpen={(path) => choose(path)} onClose={() => setPaged(null)} />
      ) : open ? (
        <NoteCard
          open={open}
          note={note}
          as={as}
          fits={own}
          way={shownOwn}
          onWay={pickMode}
          view={view}
          onView={setView}
          correcting={correcting}
          context={context}
          jump={jump}
          onJump={(line) => setJump({ line, key: Date.now() })}
          wrote={wrote}
          files={written.size}
          onAccept={(all) => void accept(all ? [...written.keys()] : [open.path])}
          changed={changed}
          told={told}
          onFollow={(path) => choose(path)}
          onLoad={() => void readInto(open.path, undefined, true)}
          onLetGo={() => {
            setSaid(null);
            setOpen(null);
          }}
        />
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
          {own?.Side && <own.Side path={open.path} text={open.text} changed={shownOwn && told} />}
          <LinksPanel
            notes={notes}
            open={open.path}
            text={open.text}
            all={all}
            imports={isFoundation}
            onOpen={onChoose}
            onFold={() => fold("right", true)}
          />
        </div>
      ) : (
        <div />
      )}
      {folded.left && saying}
      {brainMenu && (
        <Menu
          of={`the brain ${brainMenu.brain}`}
          at={brainMenu}
          items={[
            ...(order.of(`brains/${brainMenu.brain}`)
              ? [{ act: "sort" as const, name: "Back to A to Z" }]
              : []),
            { act: "delete" as const, name: "Delete brain…" },
          ]}
          close={closeBrainMenu}
          act={(what) => {
            setBrainMenu(null);
            if (what === "sort") {
              void order.choose(`brains/${brainMenu.brain}`, null);
              return;
            }
            pickBrain(brainMenu.brain);
            setDeleting(brainMenu.brain);
          }}
        />
      )}
      {fileMenu && (
        <Menu of={nameOf(fileMenu.path)} at={fileMenu} close={closeFileMenu}>
          <ColourRows path={fileMenu.path} say={setSaid} />
        </Menu>
      )}
    </div>
  );
}
