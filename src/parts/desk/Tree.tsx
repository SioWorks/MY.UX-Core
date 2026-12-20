import { Button, Field, type Moved, type NoteEntry, nameOf, type PartNotes } from "@myux/kit";
import {
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { REFUSED } from "./words";

// THE TREE of a brain: folders, opened and closed — kept on this computer —
// notes and folders made, renamed and moved by dragging, every link to them
// mended by the engine; put in the system's bin after a question. A dot marks
// a note changed outside MY.UX since it was last looked at.

type Kind = NoteEntry["kind"];
type Menu = { entry: NoteEntry; x: number; y: number };
type Making = { parent: string; kind: Kind };
type Binning = { entry: NoteEntry; said: string };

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

/** What the Desk says after a move, the mended links counted. */
function movedWords(word: string, done: Moved): string {
  if (!done.links) return word;
  return `${word} ${count(done.links, "link", "links")} in ${count(done.notes.length, "note", "notes")} written anew.`;
}

export type TreeProps = {
  notes: PartNotes;
  brain: string;
  /** Where the open folders are kept, on this computer. */
  storeKey: string;
  entries: NoteEntry[];
  current: string | null;
  isMarked: (entry: NoteEntry) => boolean;
  /** False — and said — while typing is unsaved. */
  mayChange: () => boolean;
  onOpen: (path: string) => void;
  onMade: (path: string, kind: Kind) => void;
  onMoved: (from: string, done: Moved) => void;
  onBinned: (path: string) => void;
  say: (text: string, good?: boolean) => void;
};

export function Tree(props: TreeProps) {
  const { notes, brain, storeKey, entries, current, isMarked, mayChange, say } = props;
  const top = `brains/${brain}`;
  const [opened, setOpened] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(storeKey) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });
  const [menu, setMenu] = useState<Menu | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [making, setMaking] = useState<Making | null>(null);
  const [binning, setBinning] = useState<Binning | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  function keepOpened(next: Set<string>) {
    setOpened(next);
    localStorage.setItem(storeKey, JSON.stringify([...next]));
  }
  const toggle = (path: string) => {
    const next = new Set(opened);
    if (!next.delete(path)) next.add(path);
    keepOpened(next);
  };

  // the open note's folders open with it
  useEffect(() => {
    if (!current?.startsWith(`${top}/`)) return;
    const next = new Set(opened);
    for (let p = parentOf(current); p.length > top.length; p = parentOf(p)) next.add(p);
    if (next.size !== opened.size) keepOpened(next);
  }, [current]);

  const children = useMemo(() => {
    const map = new Map<string, NoteEntry[]>();
    for (const e of entries) {
      const list = map.get(parentOf(e.path)) ?? [];
      list.push(e);
      map.set(parentOf(e.path), list);
    }
    for (const list of map.values()) list.sort(byName);
    return map;
  }, [entries]);

  // a closed folder shows the dot of a marked note inside it
  const markedFolders = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.kind !== "note" || !isMarked(e)) continue;
      for (let p = parentOf(e.path); p.length > top.length; p = parentOf(p)) set.add(p);
    }
    return set;
  }, [entries, isMarked, top]);

  async function move(from: string, to: string, word: string) {
    const r = await notes.move(from, to);
    if (!r.ok) {
      say(REFUSED[r.reason]);
      return;
    }
    if (opened.has(from)) {
      const next = new Set([...opened].filter((p) => p !== from && !p.startsWith(`${from}/`)));
      next.add(r.value.path);
      keepOpened(next);
    }
    props.onMoved(from, r.value);
    say(movedWords(word, r.value), true);
  }

  async function rename(entry: NoteEntry, value: string) {
    setRenaming(null);
    const name = value.trim().replace(/\.md$/i, "");
    if (!name || name === shown(entry) || !mayChange()) return;
    await move(
      entry.path,
      `${parentOf(entry.path)}/${name}${entry.kind === "note" ? ".md" : ""}`,
      "Renamed.",
    );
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
      if (n) said = `${count(n, "note points", "notes point")} to it.`;
    } else {
      const n = entries.filter(
        (e) => e.kind === "note" && e.path.startsWith(`${entry.path}/`),
      ).length;
      if (n) said = `It holds ${count(n, "note", "notes")}.`;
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

  // dragging: onto a folder, into it; onto a note, into its folder; onto the tree, to the brain's top
  const targetOf = (e: NoteEntry) => (e.kind === "folder" ? e.path : parentOf(e.path));
  const canDrop = (target: string) =>
    dragging !== null &&
    parentOf(dragging) !== target &&
    target !== dragging &&
    !target.startsWith(`${dragging}/`);
  const dragOver = (event: DragEvent, target: string) => {
    if (!canDrop(target)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setOver(target);
  };
  const drop = (event: DragEvent, target: string) => {
    event.preventDefault();
    event.stopPropagation();
    const from = dragging;
    setDragging(null);
    setOver(null);
    if (!from || parentOf(from) === target || !mayChange()) return;
    void move(from, `${target}/${baseOf(from)}`, "Moved.");
  };

  function rowKeys(event: KeyboardEvent, entry: NoteEntry) {
    if (event.key === "F2") {
      event.preventDefault();
      setRenaming(entry.path);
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
          const marked = folder ? !isOpen && markedFolders.has(entry.path) : isMarked(entry);
          const target = targetOf(entry);
          return (
            <li key={entry.path}>
              {renaming === entry.path ? (
                <div className="desk-item" style={{ paddingLeft: `${depth * 14}px` }}>
                  <NameField
                    label={`New name for ${name}`}
                    initial={name}
                    done={(value) =>
                      value === null ? setRenaming(null) : void rename(entry, value)
                    }
                  />
                </div>
              ) : (
                <div className={`desk-item${folder && over === entry.path ? " desk-drop" : ""}`}>
                  <button
                    type="button"
                    className={`desk-row${folder ? " desk-folder" : ""}`}
                    style={{ paddingLeft: `${10 + depth * 14}px` }}
                    aria-current={!folder && current === entry.path}
                    aria-expanded={folder ? isOpen : undefined}
                    title={marked ? "Changed outside since you last looked" : undefined}
                    draggable
                    onDragOver={(e) => dragOver(e, target)}
                    onDragLeave={() => setOver((o) => (o === target ? null : o))}
                    onDrop={(e) => drop(e, target)}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", entry.path);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(entry.path);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    onClick={() => (folder ? toggle(entry.path) : props.onOpen(entry.path))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu({ entry, x: e.clientX, y: e.clientY });
                    }}
                    onKeyDown={(e) => rowKeys(e, entry)}
                  >
                    {folder && <span className="desk-caret" aria-hidden="true" />}
                    <span className="desk-name">{name}</span>
                    {marked && <span className="desk-dot" aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="desk-more"
                    aria-label={`Actions for ${name}`}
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
        className={`desk-tree${over === top ? " desk-drop" : ""}`}
        aria-label={`The brain ${brain}`}
        onDragOver={(e) => dragOver(e, top)}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
        }}
        onDrop={(e) => drop(e, top)}
      >
        {render(top, 0)}
      </ul>
      {menu && (
        <TreeMenu
          menu={menu}
          close={() => setMenu(null)}
          act={(what) => {
            const { entry } = menu;
            setMenu(null);
            if (what === "rename") setRenaming(entry.path);
            if (what === "bin") void askBin(entry);
            if (what === "note" || what === "folder") {
              if (!opened.has(entry.path)) toggle(entry.path);
              setMaking({ parent: entry.path, kind: what });
            }
          }}
        />
      )}
      {binning && (
        <div className="desk-confirm" role="alertdialog" aria-label="Move to the bin">
          <p>
            Move “{shown(binning.entry)}” to the bin?{binning.said && ` ${binning.said}`}
          </p>
          <div className="desk-make">
            <Button main onClick={() => void bin(binning.entry)}>
              Move to bin
            </Button>
            <Button onClick={() => setBinning(null)}>Keep</Button>
          </div>
        </div>
      )}
    </>
  );
}

type Act = "note" | "folder" | "rename" | "bin";

/** The actions of one note or folder, where it was asked for: right-click, or its ⋯. */
function TreeMenu({
  menu,
  close,
  act,
}: {
  menu: Menu;
  close: () => void;
  act: (what: Act) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const items: { act: Act; name: string }[] = [
    ...(menu.entry.kind === "folder"
      ? [
          { act: "note" as const, name: "New note here" },
          { act: "folder" as const, name: "New folder here" },
        ]
      : []),
    { act: "rename", name: "Rename" },
    { act: "bin", name: "Move to bin" },
  ];

  useEffect(() => {
    box.current?.querySelector("button")?.focus();
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("mousedown", away);
    return () => window.removeEventListener("mousedown", away);
  }, [close]);

  function keys(event: KeyboardEvent) {
    const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      buttons[(at + step + buttons.length) % buttons.length]?.focus();
    }
  }

  // drawn at the page's top: a panel that moves in would otherwise carry it off the pointer
  return createPortal(
    <div
      ref={box}
      className="desk-menu"
      role="menu"
      aria-label={`Actions for ${shown(menu.entry)}`}
      style={{ left: menu.x, top: menu.y }}
      onKeyDown={keys}
      tabIndex={-1}
    >
      {items.map((item) => (
        <button
          key={item.act}
          type="button"
          role="menuitem"
          className="desk-menu-item"
          onClick={() => act(item.act)}
        >
          {item.name}
        </button>
      ))}
    </div>,
    document.body,
  );
}

/** A name typed in place: Enter or leaving it keeps it, Esc lets it go — answered once. */
function NameField({
  label,
  initial,
  done,
}: {
  label: string;
  initial: string;
  done: (value: string | null) => void;
}) {
  const answered = useRef(false);
  const answer = (value: string | null) => {
    if (answered.current) return;
    answered.current = true;
    done(value);
  };
  return (
    <Field
      aria-label={label}
      defaultValue={initial}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") answer(e.currentTarget.value);
        if (e.key === "Escape") answer(null);
      }}
      onBlur={(e) => answer(e.currentTarget.value)}
    />
  );
}
