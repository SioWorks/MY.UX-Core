import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Annotation, Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { linesOf, linksIn, linkTo, nameOf, placeOf, resolve, type WrittenPlace } from "@myux/kit";
import { type CSSProperties, useEffect, useRef } from "react";
import { wrap } from "./format";
import { type LinkContext, linkContext, liveView } from "./live";
import { marks, showMarks } from "./marks";

// THE EDITOR: CodeMirror, which keeps the text exactly as written — an AI and
// git write the same files, and an editor that rewrote a note's marks would
// leave noise in every change. Live view or source, one press apart.

export type Mode = "live" | "source";

type Props = {
  text: string;
  onText: (text: string) => void;
  mode: Mode;
  /** The note's own path, and every note: for links. */
  context: LinkContext;
  /** A link followed: ⌘-click on a Mac, Ctrl-click elsewhere. */
  onFollow: (path: string) => void;
  onCursor?: (line: number, words: number) => void;
  /** Go to a line — a new key each time. */
  jump?: { line: number; key: number };
  /** The editor itself, once made; null when it goes. */
  onView?: (view: EditorView | null) => void;
  /** The size of its text, in points. */
  size?: number;
  /** What MY.UX wrote in it by itself, marked until it is accepted. */
  wrote?: readonly WrittenPlace[];
  /** Only read: nothing typed goes in. */
  still?: boolean;
};

const NONE: readonly WrittenPlace[] = [];

const looks = HighlightStyle.define([
  { tag: tags.heading1, fontSize: "1.75em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.heading2, fontSize: "1.3em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.heading3, fontSize: "1.12em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.strong, fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.link, color: "var(--mx-accent-text)" },
  { tag: tags.url, color: "var(--mx-faint)" },
  { tag: tags.monospace, fontFamily: "var(--mx-face-label)", color: "var(--mx-ink)" },
  { tag: tags.quote, color: "var(--mx-dim)" },
  { tag: tags.processingInstruction, color: "var(--mx-faint)" },
  { tag: tags.labelName, color: "var(--mx-faint)" },
  { tag: tags.contentSeparator, color: "var(--mx-faint)" },
]);

/** On a text taken in from outside: it is no typing. */
const fromFile = Annotation.define<boolean>();

/** Typing [[ offers every note; the one picked is written as a path from this note. */
function linkPicker(context: CompletionContext): CompletionResult | null {
  const typed = context.matchBefore(/\[\[[^\]\n]*/);
  if (!typed) return null;
  const { path, notes } = context.state.facet(linkContext);
  const options: Completion[] = notes
    .filter((n) => n !== path)
    .map((n) => ({
      label: nameOf(n),
      detail: n.split("/").slice(1, -1).join("/"),
      apply: (view, _completion, _from, to) => {
        const insert = linkTo(path, n);
        const end = view.state.doc.sliceString(to, to + 2) === "]]" ? to + 2 : to;
        view.dispatch({
          changes: { from: typed.from, to: end, insert },
          selection: { anchor: typed.from + insert.length },
        });
      },
    }));
  return { from: typed.from + 2, options, validFor: /^[^\]\n]*$/ };
}

/** The link under a point of the text, if there is one, and where it leads. */
function linkAt(view: EditorView, pos: number): string | null {
  const line = view.state.doc.lineAt(pos);
  const at = pos - line.from;
  const { path, notes, imports } = view.state.facet(linkContext);
  const link = linksIn(line.text, imports).find((l) => at >= l.from && at <= l.to);
  return link ? resolve(path, link, notes) : null;
}

/** The text as the editor holds it, and with the line ends its file has: a file from Windows stays one. */
const flat = (text: string) => text.replace(/\r\n?/g, "\n");
const asIn = (file: string, text: string) => {
  const windows = file.split("\r\n").length - 1;
  return windows > file.split("\n").length - 1 - windows ? text.replace(/\n/g, "\r\n") : text;
};

const words = (text: string) => text.match(/\S+/g)?.length ?? 0;

export function Editor({
  text,
  onText,
  mode,
  context,
  onFollow,
  onCursor,
  jump,
  onView,
  size,
  wrote = NONE,
  still = false,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef(new Compartment());
  const known = useRef(new Compartment());
  const file = useRef(text);
  // emptied, it is still the file it was
  if (text.includes("\n")) file.current = text;
  const handlers = useRef({ onText, onFollow, onCursor, onView });
  handlers.current = { onText, onFollow, onCursor, onView };

  // made once: text, mode and links reach it through the effects below
  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text,
        extensions: [
          history(),
          keymap.of([
            {
              key: "Mod-b",
              run: (v) => {
                if (!v.state.readOnly) wrap(v, "**");
                return true;
              },
            },
            {
              key: "Mod-i",
              run: (v) => {
                if (!v.state.readOnly) wrap(v, "*");
                return true;
              },
            },
            // ⌘[ and ⌘] fold the Desk's sides, not indent a line
            ...defaultKeymap.filter((k) => k.key !== "Mod-[" && k.key !== "Mod-]"),
            ...historyKeymap,
          ]),
          markdown(),
          syntaxHighlighting(looks),
          EditorView.lineWrapping,
          known.current.of(linkContext.of(context)),
          live.current.of(mode === "live" ? liveView : []),
          marks,
          EditorState.readOnly.of(still),
          autocompletion({ override: [linkPicker], icons: false }),
          EditorView.contentAttributes.of({ "aria-label": "The note", spellcheck: "false" }),
          EditorView.domEventHandlers({
            mousedown: (event, v) => {
              if (!(event.metaKey || event.ctrlKey)) return false;
              const pos = v.posAtCoords({ x: event.clientX, y: event.clientY });
              const to = pos === null ? null : linkAt(v, pos);
              if (!to) return false;
              event.preventDefault();
              handlers.current.onFollow(to);
              return true;
            },
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((t) => t.annotation(fromFile)))
              handlers.current.onText(asIn(file.current, u.state.doc.toString()));
            if (u.docChanged || u.selectionSet) {
              const line = u.state.doc.lineAt(u.state.selection.main.head).number;
              handlers.current.onCursor?.(line, words(u.state.doc.toString()));
            }
          }),
        ],
      }),
    });
    view.current = v;
    handlers.current.onCursor?.(1, words(text));
    handlers.current.onView?.(v);
    return () => {
      handlers.current.onView?.(null);
      v.destroy();
      view.current = null;
    };
  }, []);

  // the marks, drawn anew when they change; a file opened with some shows the first of them
  const shownFirst = useRef(false);
  const marked = useRef(wrote);
  marked.current = wrote;
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: showMarks.of(wrote) });
    const [first] = wrote;
    if (!first || shownFirst.current || jump) return;
    shownFirst.current = true;
    const at = placeOf(linesOf(v.state.doc.toString()), first);
    if (at !== null)
      v.dispatch({
        effects: EditorView.scrollIntoView(v.state.doc.line(at + 1).from, { yMargin: 80 }),
      });
  }, [wrote]);

  // a text from outside — read from disk, taken in — replaces what is shown
  useEffect(() => {
    const v = view.current;
    const insert = flat(text);
    if (!v || v.state.doc.toString() === insert) return;
    const head = Math.min(v.state.selection.main.head, insert.length);
    v.dispatch({
      annotations: fromFile.of(true),
      changes: { from: 0, to: v.state.doc.length, insert },
      selection: { anchor: head },
      effects: showMarks.of(marked.current),
    });
  }, [text]);

  useEffect(() => {
    view.current?.dispatch({ effects: live.current.reconfigure(mode === "live" ? liveView : []) });
  }, [mode]);

  useEffect(() => {
    view.current?.dispatch({ effects: known.current.reconfigure(linkContext.of(context)) });
  }, [context]);

  useEffect(() => {
    const v = view.current;
    if (!v || !jump) return;
    const line = v.state.doc.line(Math.min(Math.max(1, jump.line), v.state.doc.lines));
    // the line sent to — a search's finding, a log's next words — stands in the middle of the view
    v.dispatch({
      selection: { anchor: line.from },
      effects: EditorView.scrollIntoView(line.from, { y: "center" }),
    });
    v.focus();
  }, [jump]);

  return (
    <div
      ref={host}
      className={`desk-editor ${mode}`}
      style={size ? ({ "--desk-size": `${size}px` } as CSSProperties) : undefined}
    />
  );
}
