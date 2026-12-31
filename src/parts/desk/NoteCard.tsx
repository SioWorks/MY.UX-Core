import type { EditorView } from "@codemirror/view";
import {
  Button,
  type NotesAdded,
  nameOf,
  Panel,
  Pill,
  Segments,
  shortcutLabel,
  type ToldChange,
  useColoured,
  type Written,
  type WrittenPlace,
} from "@myux/kit";
import { type ComponentProps, useState } from "react";
import { ChangedBar } from "./Changed";
import { CorrectedFoot, type useCorrecting } from "./Correcting";
import { Editor, type Mode } from "./editor/Editor";
import { PAGES, Toolbar } from "./editor/Toolbar";
import type { Open } from "./left";
import type { useOpenNote } from "./useOpenNote";
import type { useShownAs } from "./useShownAs";
import { WroteBar } from "./Wrote";

// THE OPEN NOTE'S CARD: its name and how it is shown; what MY.UX wrote in it, what became of it on disk,
// what changed from outside; the text, in the editor or in the way of the part that adds one; and Save.

export const MODES = [
  { value: "live", name: "Live" },
  { value: "source", name: "Source" },
] as const;
/** The way of the part that adds one, beside Live and Source. */
export const OWN = "own";

export function NoteCard({
  open,
  note: { setOpen, type, save, keepMine },
  as: { mode, page, setPage, swatches, pageStyle, size, setSize },
  fits,
  way,
  onWay,
  view,
  onView,
  correcting,
  context,
  jump,
  onJump,
  wrote,
  files,
  onAccept,
  changed,
  told,
  onFollow,
  onLoad,
  onLetGo,
}: {
  open: Open;
  note: Pick<ReturnType<typeof useOpenNote>, "setOpen" | "type" | "save" | "keepMine">;
  as: ReturnType<typeof useShownAs>;
  /** The part with a way of its own to show this note; and the same, while the note is shown that way. */
  fits: NotesAdded | undefined;
  way: NotesAdded | undefined;
  onWay: (way: Mode | typeof OWN) => void;
  view: EditorView | null;
  onView: (view: EditorView | null) => void;
  correcting: ReturnType<typeof useCorrecting>;
  context: ComponentProps<typeof Editor>["context"];
  jump: { line: number; key: number } | undefined;
  onJump: (line: number) => void;
  /** What MY.UX wrote in it by itself; in how many files it did; accepted, here or in all of them. */
  wrote: Written | undefined;
  files: number;
  onAccept: (all: boolean) => void;
  /** What changed in it from outside: its places, and as it is told. */
  changed: WrittenPlace[];
  told: ToldChange[];
  onFollow: (path: string) => void;
  /** The file is read over what is typed. */
  onLoad: () => void;
  onLetGo: () => void;
}) {
  const coloured = useColoured();
  const [cursor, setCursor] = useState({ line: 1, words: 0 });
  const [whereSaid, setWhereSaid] = useState("");
  const unsaved = open.text !== open.saved;
  const changedBar = open.changed && (open.changed.made !== null || told.length > 0) && (
    <ChangedBar
      key={`changed ${open.path}`}
      told={told}
      onShow={(line) => onJump(Math.max(1, line))}
      onHide={() => setOpen((o) => o && { ...o, changed: null })}
    />
  );

  return (
    <Panel className="desk-note" order={1} aria-label="Note">
      <div className="desk-note-bar">
        {way?.Head ? (
          <way.Head path={open.path} text={open.text} />
        ) : (
          <div className="desk-note-name">
            <h2 className="mx-title" {...coloured(open.path)}>
              {nameOf(open.path)}
            </h2>
            <span className="desk-path">{open.path}</span>
          </div>
        )}
        <div className="desk-note-views">
          {!way && (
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
                  onClick={() => setPage(p.value)}
                />
              ))}
            </fieldset>
          )}
          <Segments
            label="How the note is shown"
            options={fits ? [{ value: OWN, name: fits.name }, ...MODES] : MODES}
            value={way ? OWN : mode}
            onChange={onWay}
          />
        </div>
      </div>
      {wrote && (
        <WroteBar
          file={wrote}
          text={open.text}
          line={way ? 0 : cursor.line}
          files={files}
          onShow={(line) => {
            if (way) onWay(mode); // the marks stand in the text itself
            onJump(line);
          }}
          onAccept={(all) => onAccept(all)}
        />
      )}
      {open.disk === "changed" && (
        <div role="alert" className="desk-alert">
          <Pill tone="needs">changed on disk</Pill>
          <p>Changed on disk.</p>
          <Button main onClick={() => onLoad()}>
            Load the file
          </Button>
          <Button onClick={() => void keepMine()}>Keep mine</Button>
        </div>
      )}
      {open.disk === "gone" && (
        <div role="alert" className="desk-alert">
          <Pill tone="needs">gone</Pill>
          <p>No longer on disk.</p>
          <Button main onClick={() => void keepMine()}>
            Keep mine
          </Button>
          <Button onClick={onLetGo}>Let it go</Button>
        </div>
      )}
      {way && changedBar}
      {way ? (
        <way.View
          key={open.path}
          path={open.path}
          text={open.text}
          changed={told}
          jump={jump}
          onText={type}
          onWhere={setWhereSaid}
        />
      ) : (
        <>
          <Toolbar view={view} size={size} onSize={setSize} />
          {changedBar}
          <div className={`desk-page ${page}`} style={pageStyle}>
            <Editor
              key={open.path}
              text={open.text}
              onText={type}
              mode={mode}
              context={context}
              onFollow={onFollow}
              onCursor={(line, words) => setCursor({ line, words })}
              jump={jump}
              onView={onView}
              size={size}
              wrote={wrote?.places}
              changed={changed}
              onCorrect={
                correcting.asks ? (from, to) => void correcting.correct(from, to) : undefined
              }
              onCorrected={correcting.onCorrected}
            />
          </div>
        </>
      )}
      <div className="desk-foot">
        <Button main disabled={!unsaved || open.disk !== "same"} onClick={() => void save()}>
          Save <span className="mx-keys">{shortcutLabel("mod+s")}</span>
        </Button>
        {unsaved ? <Pill tone="now">Not saved</Pill> : <Pill tone="good">Saved</Pill>}
        {!way && <CorrectedFoot of={correcting} view={view} />}
        <span className="desk-where">
          {way
            ? whereSaid
            : `line ${cursor.line} · ${cursor.words} ${cursor.words === 1 ? "word" : "words"}`}
        </span>
      </div>
    </Panel>
  );
}
