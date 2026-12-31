import {
  Button,
  Field,
  inOrder,
  Menu,
  type Moved,
  type NoteEntry,
  nameOf,
  type PartNotes,
  REFUSED,
  useColoured,
  useOrder,
  type Written,
} from "@myux/kit";
import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ColourRows } from "./ColourRows";
import { WroteMark, wroteWords } from "./Wrote";

// THE TREE of a brain: folders, opened and closed; notes and folders made,
// renamed and moved by dragging — into a folder, or between two rows, where
// they then stand — every link to them mended by the engine; put in the
// system's bin after a question. A folder nobody put in order stands folders
// first, A to Z; the order given to one is the home's. A dot marks
// a note changed outside MY.UX since it was last looked at; a count, one MY.UX
// wrote in by itself and nobody has accepted yet.

type Kind = NoteEntry["kind"];
type Asked = { entry: NoteEntry; x: number; y: number };
type Making = { parent: string; kind: Kind };
type Binning = { entry: NoteEntry; said: string };
/** Where what is dragged would go: into a folder, or beside a row, before or after it. */
type Aim = { into: string } | { beside: NoteEntry; after: boolean };

/** How much of a closed folder's row, above and below, means beside it; the middle means into it. */
const EDGE = 0.28;

const OUTSIDE = "Changed outside since you last looked";
const WROTE_IN = "MY.UX wrote in it";

const parentOf = (p: string) => p.slice(0, p.lastIndexOf("/"));
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const shown = (e: NoteEntry) => (e.kind === "note" ? nameOf(e.path) : baseOf(e.path));
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const byName = (a: NoteEntry, b: NoteEntry) =>
  a.kind !== b.kind
    ? a.kind === "folder"
      ? -1
      : 1
    : shown(a).localeCompare(shown(b), undefined, { numeric: true, sensitivity: "base" });

/** What the Desk says after a move, the mended links counted, and the notes whose links could not be. */
function movedWords(word: string, done: Moved): string {
  const said = [word];
  if (done.links)
    said.push(
      `${count(done.links, "link", "links")} in ${count(done.notes.length, "note", "notes")} updated.`,
    );
  if (done.left)
    said.push(
      `MY.UX couldn't update the links in ${done.left.map((at) => `“${nameOf(at)}”`).join(", ")}. Change them there yourself.`,
    );
  return said.join(" ");
}

export type TreeProps = {
  notes: PartNotes;
  brain: string;
  /** The folders that are open. */
  opened: ReadonlySet<string>;
  onOpened: (next: ReadonlySet<string>) => void;
  entries: NoteEntry[];
  current: string | null;
  isMarked: (entry: NoteEntry) => boolean;
  /** What MY.UX wrote by itself and is not accepted yet, by note. */
  written: ReadonlyMap<string, Written>;
  /** A note's row as another part draws it; nothing for its name. */
  rowOf: (path: string) => ReactNode;
  /** False — and said — while typing is unsaved. */
  mayChange: () => boolean;
  onOpen: (path: string) => void;
  onMade: (path: string, kind: Kind) => void;
  onMoved: (from: string, done: Moved) => void;
  onBinned: (path: string) => void;
  say: (text: string, good?: boolean) => void;
};

/** Drawn again when something it shows changes, and not at every letter written in the note beside it. */
export const Tree = memo(function Tree(props: TreeProps) {
  const { notes, brain, opened, entries, current, isMarked, written, rowOf, mayChange, say } =
    props;
  const top = `brains/${brain}`;
  const coloured = useColoured();
  const order = useOrder();
  const [menu, setMenu] = useState<Asked | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [making, setMaking] = useState<Making | null>(null);
  const [binning, setBinning] = useState<Binning | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [aim, setAim] = useState<Aim | null>(null);
  /** The row that had the keys when it was moved or renamed with them, or asked about: it has them again where it stands now. */
  const keyed = useRef<string | null>(null);
  const tree = useRef<HTMLUListElement>(null);

  const toggle = (path: string) => {
    const next = new Set(opened);
    if (!next.delete(path)) next.add(path);
    props.onOpened(next);
  };

  const children = useMemo(() => {
    const map = new Map<string, NoteEntry[]>();
    for (const e of entries) {
      const list = map.get(parentOf(e.path)) ?? [];
      list.push(e);
      map.set(parentOf(e.path), list);
    }
    for (const [folder, list] of map) map.set(folder, inOrder(list, order.of(folder), byName));
    return map;
  }, [entries, order]);

  useEffect(() => {
    void [children, renaming, binning];
    if (!keyed.current) return;
    const row = [...(tree.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])].find(
      (r) => r.dataset.row === keyed.current,
    );
    // under its new name it stands there a moment later
    if (!row) return;
    keyed.current = null;
    // gone somewhere else meanwhile, the keys stay there
    if (document.activeElement !== document.body && document.activeElement !== row) return;
    row.focus();
    row.scrollIntoView({ block: "nearest" });
  }, [children, renaming, binning]);

  // a closed folder shows the dot of a marked note inside it, or of one MY.UX wrote in — and says which
  const markedFolders = useMemo(() => {
    const said = new Map<string, string>();
    for (const e of entries) {
      if (e.kind !== "note") continue;
      const own = written.has(e.path);
      if (!own && !isMarked(e)) continue;
      for (let p = parentOf(e.path); p.length > top.length; p = parentOf(p))
        if (!own || !said.has(p)) said.set(p, own ? WROTE_IN : OUTSIDE);
    }
    return said;
  }, [entries, isMarked, written, top]);

  /** Moves or renames; where it stands now, or null when it was refused. */
  async function move(from: string, to: string, word: string): Promise<string | null> {
    const r = await notes.move(from, to);
    if (!r.ok) {
      say(REFUSED[r.reason]);
      return null;
    }
    if (opened.has(from)) {
      const next = new Set([...opened].filter((p) => p !== from && !p.startsWith(`${from}/`)));
      next.add(r.value.path);
      props.onOpened(next);
    }
    props.onMoved(from, r.value);
    say(movedWords(word, r.value), !r.value.left);
    return r.value.path;
  }

  const namesOf = (folder: string) => (children.get(folder) ?? []).map((e) => baseOf(e.path));
  /** What is in a folder, with this name before that one; at the end where there is none. */
  function placed(folder: string, name: string, before: string | null): string[] {
    const names = namesOf(folder).filter((n) => n !== name);
    const at = before === null ? -1 : names.indexOf(before);
    names.splice(at < 0 ? names.length : at, 0, name);
    return names;
  }
  /** Keeps a folder's order. One nobody put in order, asked for as it stands from A to Z, stays without. */
  async function keepOrder(folder: string, names: string[], came?: NoteEntry): Promise<void> {
    if (!order.of(folder)) {
      const all = [...(children.get(folder) ?? []), ...(came ? [came] : [])].sort(byName);
      if (all.map((e) => baseOf(e.path)).join("/") === names.join("/")) return;
    }
    const r = await order.choose(folder, names);
    if (!r.ok) say(REFUSED[r.reason]);
  }

  /** Puts what is dragged into a folder, before the one named, or at the folder's end. */
  async function put(from: string, folder: string, before: string | null): Promise<void> {
    const [name, entry] = [baseOf(from), entries.find((e) => e.path === from)];
    if (parentOf(from) === folder) {
      await keepOrder(folder, placed(folder, name, before));
      return;
    }
    if (!entry || !mayChange()) return;
    // its place is worked out from what stands there now; the move brings the tree anew
    const names = placed(folder, name, before);
    const now = await move(from, `${folder}/${name}`, "Moved.");
    if (now === `${folder}/${name}`) await keepOrder(folder, names, { ...entry, path: now });
  }

  async function rename(entry: NoteEntry, value: string | null, byKeys: boolean) {
    setRenaming(null);
    if (byKeys) keyed.current = entry.path;
    const name = (value ?? "").trim().replace(/\.md$/i, "");
    if (!name || name === shown(entry) || !mayChange()) return;
    const now = await move(
      entry.path,
      `${parentOf(entry.path)}/${name}${entry.kind === "note" ? ".md" : ""}`,
      "Renamed.",
    );
    if (now && byKeys) keyed.current = now;
  }

  async function make(parent: string, kind: Kind, value: string) {
    setMaking(null);
    const name = value.trim().replace(/\.md$/i, "");
    if (!name) return;
    if (kind === "note" && !mayChange()) return;
    const path = `${parent}/${name}${kind === "note" ? ".md" : ""}`;
    const r = kind === "note" ? await notes.save(path, "", null) : await notes.makeFolder(path);
    if (!r.ok) {
      say(REFUSED[r.reason]);
      return;
    }
    props.onMade(path, kind);
  }

  async function askBin(entry: NoteEntry) {
    let said = "";
    if (entry.kind === "note") {
      const r = await notes.pointedFrom(entry.path);
      const n = r.ok ? new Set(r.value.map((p) => p.path)).size : 0;
      if (n) said = `${count(n, "note links", "notes link")} to it.`;
    } else {
      const n = entries.filter(
        (e) => e.kind === "note" && e.path.startsWith(`${entry.path}/`),
      ).length;
      if (n) said = `It contains ${count(n, "note", "notes")}.`;
    }
    setBinning({ entry, said });
  }

  async function bin(entry: NoteEntry) {
    setBinning(null);
    if (!mayChange()) return;
    const r = await notes.trash(entry.path);
    if (!r.ok) {
      say(REFUSED[r.reason]);
      return;
    }
    props.onBinned(entry.path);
    say("Moved to the bin.", true);
  }

  // dragging: onto a folder's middle, into it; onto a row's edge, beside it; below them all, to the
  // brain's end
  /** The name a row dropped there stands before; null, at the folder's end. */
  function beforeAt(of: { beside: NoteEntry; after: boolean }): string | null {
    const names = namesOf(parentOf(of.beside.path));
    const at = names.indexOf(baseOf(of.beside.path)) + (of.after ? 1 : 0);
    // the one dragged is no neighbour of itself
    return names.slice(at).find((n) => `${parentOf(of.beside.path)}/${n}` !== dragging) ?? null;
  }
  const holds = (folder: string) =>
    dragging !== null && (folder === dragging || folder.startsWith(`${dragging}/`));
  /** Whether letting go there changes anything. */
  function leads(to: Aim): boolean {
    if (dragging === null) return false;
    if ("into" in to) return !holds(to.into) && parentOf(dragging) !== to.into;
    const folder = parentOf(to.beside.path);
    if (holds(folder)) return false;
    if (folder !== parentOf(dragging)) return true;
    const names = namesOf(folder);
    return placed(folder, baseOf(dragging), beforeAt(to)).join("/") !== names.join("/");
  }
  function aimAt(event: DragEvent, entry: NoteEntry): Aim {
    const r = event.currentTarget.getBoundingClientRect();
    const at = (event.clientY - r.top) / r.height;
    if (entry.kind === "note") return { beside: entry, after: at > 0.5 };
    if (at < EDGE) return { beside: entry, after: false };
    // below an open folder stands what is in it
    if (at > 1 - EDGE && !opened.has(entry.path)) return { beside: entry, after: true };
    return { into: entry.path };
  }
  const sameAim = (a: Aim | null, b: Aim | null) =>
    a === b ||
    (a !== null &&
      b !== null &&
      ("into" in a
        ? "into" in b && a.into === b.into
        : "beside" in b && a.beside.path === b.beside.path && a.after === b.after));
  function dragOver(event: DragEvent, to: Aim) {
    event.stopPropagation();
    const good = leads(to);
    if (good) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
    setAim((was) => (good ? (sameAim(was, to) ? was : to) : null));
  }
  function drop(event: DragEvent, to: Aim) {
    event.preventDefault();
    event.stopPropagation();
    const from = dragging;
    const good = leads(to);
    setDragging(null);
    setAim(null);
    if (!from || !good) return;
    if ("into" in to) {
      if (mayChange()) void move(from, `${to.into}/${baseOf(from)}`, "Moved.");
    } else void put(from, parentOf(to.beside.path), beforeAt(to));
  }
  /** Below the last row: the end of the brain's top. Between two rows, the aim stays as it is. */
  const last = (children.get(top) ?? []).at(-1);
  const isBelow = (event: DragEvent) =>
    event.clientY > (tree.current?.lastElementChild?.getBoundingClientRect().bottom ?? 0);

  /** One step up or down among those beside it, with the keys. */
  function step(entry: NoteEntry, by: 1 | -1) {
    const folder = parentOf(entry.path);
    const names = namesOf(folder);
    const at = names.indexOf(baseOf(entry.path));
    const to = at + by;
    if (to < 0 || to >= names.length) return;
    names.splice(to, 0, ...names.splice(at, 1));
    keyed.current = entry.path;
    void keepOrder(folder, names);
  }

  /** The whole menu, here; elsewhere on the Desk a right-click on a file gives its colours. */
  function askMenu(event: MouseEvent, entry: NoteEntry) {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ entry, x: event.clientX, y: event.clientY });
  }

  function rowKeys(event: KeyboardEvent, entry: NoteEntry) {
    if (event.key === "F2") {
      event.preventDefault();
      setRenaming(entry.path);
    }
    if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      step(entry, event.key === "ArrowUp" ? -1 : 1);
    }
  }

  function render(parent: string, depth: number): ReactNode {
    const list = children.get(parent) ?? [];
    const madeHere = making?.parent === parent && (
      <li className="desk-item" style={{ paddingLeft: `${depth * 14}px` }}>
        <NameField
          label={
            making.kind === "note"
              ? `New note's name in ${baseOf(parent)}`
              : `New folder's name in ${baseOf(parent)}`
          }
          initial=""
          done={(value) =>
            value === null ? setMaking(null) : void make(parent, making.kind, value)
          }
        />
      </li>
    );
    return (
      <>
        {madeHere}
        {list.map((entry) => {
          const name = shown(entry);
          const folder = entry.kind === "folder";
          const isOpen = folder && opened.has(entry.path);
          const wrote = folder ? undefined : written.get(entry.path);
          const marked = folder
            ? !isOpen && markedFolders.get(entry.path)
            : !wrote && isMarked(entry) && OUTSIDE;
          const line = aim && "beside" in aim && aim.beside.path === entry.path && aim;
          const into = aim && "into" in aim && aim.into === entry.path;
          const own = folder ? null : rowOf(entry.path);
          return (
            <li key={entry.path}>
              {renaming === entry.path ? (
                <div className="desk-item" style={{ paddingLeft: `${depth * 14}px` }}>
                  <NameField
                    label={`New name for ${name}`}
                    initial={name}
                    done={(value, byKeys) => void rename(entry, value, byKeys)}
                  />
                </div>
              ) : (
                // biome-ignore lint/a11y/noStaticElementInteractions: where a row is let go; with the keys, ⌥ and an arrow move it
                <div
                  className={`desk-item${into ? " desk-drop" : ""}${line ? (line.after ? " desk-after" : " desk-before") : ""}${dragging === entry.path ? " desk-dragged" : ""}`}
                  onDragOver={(e) => dragOver(e, aimAt(e, entry))}
                  onDrop={(e) => drop(e, aimAt(e, entry))}
                  {...coloured(entry.path, !folder && current === entry.path)}
                >
                  <button
                    type="button"
                    className={`desk-row${folder ? " desk-folder" : ""}`}
                    style={{ paddingLeft: `${10 + depth * 14}px` }}
                    aria-current={!folder && current === entry.path}
                    aria-expanded={folder ? isOpen : undefined}
                    title={wrote ? wroteWords(wrote) : marked || undefined}
                    data-row={entry.path}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", entry.path);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(entry.path);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setAim(null);
                    }}
                    onClick={() => (folder ? toggle(entry.path) : props.onOpen(entry.path))}
                    onContextMenu={(e) => askMenu(e, entry)}
                    onKeyDown={(e) => rowKeys(e, entry)}
                  >
                    {folder && <span className="desk-caret" aria-hidden="true" />}
                    {own || <span className="desk-name">{name}</span>}
                    {wrote && <WroteMark file={wrote} />}
                    {marked && <span className="desk-dot" aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="desk-more"
                    aria-label={`Actions for ${name}`}
                    onContextMenu={(e) => askMenu(e, entry)}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setMenu({ entry, x: r.left, y: r.bottom });
                    }}
                  >
                    ⋯
                  </button>
                </div>
              )}
              {isOpen && <ul className="desk-branch">{render(entry.path, depth + 1)}</ul>}
            </li>
          );
        })}
      </>
    );
  }

  return (
    <>
      <ul
        ref={tree}
        className="desk-tree"
        aria-label={`The brain ${brain}`}
        onDragOver={(e) => {
          if (isBelow(e)) {
            if (last) dragOver(e, { beside: last, after: true });
          } else if (aim) e.preventDefault();
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAim(null);
        }}
        onDrop={(e) => {
          const to = isBelow(e) && last ? { beside: last, after: true } : aim;
          if (to) drop(e, to);
        }}
      >
        {render(top, 0)}
      </ul>
      {menu && (
        <Menu
          of={shown(menu.entry)}
          at={menu}
          items={actionsOf(menu.entry, Boolean(order.of(menu.entry.path)))}
          close={() => setMenu(null)}
          act={(what) => {
            const { entry } = menu;
            setMenu(null);
            if (what === "rename") setRenaming(entry.path);
            if (what === "bin") void askBin(entry);
            if (what === "sort") void order.choose(entry.path, null);
            if (what === "note" || what === "folder") {
              if (!opened.has(entry.path)) toggle(entry.path);
              setMaking({ parent: entry.path, kind: what });
            }
          }}
        >
          <ColourRows path={menu.entry.path} say={say} />
        </Menu>
      )}
      {binning && (
        <div
          key={binning.entry.path}
          className="desk-confirm"
          role="alertdialog"
          aria-label="Move to the bin"
        >
          <p>
            Move “{shown(binning.entry)}” to the bin?{binning.said && ` ${binning.said}`}
          </p>
          <div className="desk-make">
            <Button main onClick={() => void bin(binning.entry)}>
              Move to bin
            </Button>
            {/* it has the keys, and that brings the question into sight under a long tree */}
            <Button
              autoFocus
              onClick={() => {
                keyed.current = binning.entry.path;
                setBinning(null);
              }}
            >
              Keep
            </Button>
          </div>
        </div>
      )}
    </>
  );
});

type Act = "note" | "folder" | "rename" | "sort" | "bin";

/** What may be done with a note, or with a folder; `ordered`, one that was put in an order. */
const actionsOf = (entry: NoteEntry, ordered: boolean): { act: Act; name: string }[] => [
  ...(entry.kind === "folder"
    ? [
        { act: "note" as const, name: "New note here" },
        { act: "folder" as const, name: "New folder here" },
      ]
    : []),
  { act: "rename", name: "Rename" },
  ...(ordered ? [{ act: "sort" as const, name: "Back to A to Z" }] : []),
  { act: "bin", name: "Move to bin" },
];

/** A name typed in place: Enter or leaving it keeps it, Esc lets it go — answered once; `byKeys`, not by leaving it. */
function NameField({
  label,
  initial,
  done,
}: {
  label: string;
  initial: string;
  done: (value: string | null, byKeys: boolean) => void;
}) {
  const answered = useRef(false);
  const answer = (value: string | null, byKeys = true) => {
    if (answered.current) return;
    answered.current = true;
    done(value, byKeys);
  };
  return (
    <Field
      aria-label={label}
      defaultValue={initial}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          // the row has the keys again before this one is let go: it would be opened by it
          e.preventDefault();
          answer(e.currentTarget.value);
        }
        if (e.key === "Escape") answer(null);
      }}
      onBlur={(e) => answer(e.currentTarget.value, false)}
    />
  );
}
