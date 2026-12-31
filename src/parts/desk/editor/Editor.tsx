import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Annotation, Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import {
  changedIn,
  holdsMod,
  linesOf,
  linksIn,
  linkTo,
  nameOf,
  ownText,
  placeOf,
  resolve,
  type WrittenPlace,
  wordsIn,
} from "@myux/kit";
import { type CSSProperties, useEffect, useLayoutEffect, useRef } from "react";
import { correctedIn, correctionsOf, leave } from "./corrected";
import { wrap } from "./format";
import { type LinkContext, linkContext, liveView, noteLanguage } from "./live";
import { marks, showMarks } from "./marks";
import { replacing } from "./replaced";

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
  /** What changed in it from outside since it was last seen, marked while it is open. */
  changed?: readonly WrittenPlace[];
  /** Only read: nothing typed goes in. */
  still?: boolean;
  /** Has the words from here to there corrected; asked for by a right-click. */
  onCorrect?: (from: number, to: number) => void;
  /** How many places stand corrected, at every change; `typed`, when words changed. */
  onCorrected?: (places: number, typed: boolean) => void;
};

const NONE: readonly WrittenPlace[] = [];

const looks = HighlightStyle.define([
  { tag: tags.heading1, fontSize: "1.75em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.heading2, fontSize: "1.3em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.heading3, fontSize: "1.12em", fontWeight: "600", color: "var(--mx-ink)" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.strong, fontWeight: "600", color: "var(--mx-ink)" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.link, color: "var(--mx-accent-text)" },
  { tag: tags.url, color: "var(--mx-faint)" },
  { tag: tags.monospace, fontFamily: "var(--mx-face-label)", color: "var(--mx-ink)" },
  { tag: tags.quote, color: "var(--mx-dim)" },
  { tag: tags.processingInstruction, color: "var(--mx-faint)" },
  { tag: tags.labelName, color: "var(--mx-faint)" },
  { tag: tags.contentSeparator, color: "var(--mx-faint)" },
]);

/** How much stands over the editor in its panel. */
function heightOver(editor: HTMLElement | null): number | null {
  const panel = editor?.closest(".mx-panel");
  if (!editor || !panel) return null;
  return editor.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
}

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
  changed = NONE,
  still = false,
  onCorrect,
  onCorrected,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef(new Compartment());
  const known = useRef(new Compartment());
  const file = useRef(text);
  // emptied, it is still the file it was
  if (text.includes("\n")) file.current = text;
  const handlers = useRef({ onText, onFollow, onCursor, onView, onCorrect, onCorrected });
  handlers.current = { onText, onFollow, onCursor, onView, onCorrect, onCorrected };

  // made once: text, mode and links reach it through the effects below
  useEffect(() => {
    if (!host.current) return;
    /** The note's words, counted when they change and not wherever the cursor goes. */
    let counted = wordsIn(text);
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
          noteLanguage,
          syntaxHighlighting(looks),
          EditorView.lineWrapping,
          known.current.of(linkContext.of(context)),
          live.current.of(mode === "live" ? liveView : []),
          marks,
          correctionsOf(context.path),
          EditorState.readOnly.of(still),
          autocompletion({ override: [linkPicker], icons: false }),
          EditorView.contentAttributes.of({ "aria-label": "The note", spellcheck: "false" }),
          EditorView.domEventHandlers({
            mousedown: (event, v) => {
              if (event.button !== 0 || !holdsMod(event)) return false;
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
            if (u.docChanged) counted = wordsIn(u.state.doc.toString());
            if (u.docChanged || u.selectionSet)
              handlers.current.onCursor?.(
                u.state.doc.lineAt(u.state.selection.main.head).number,
                counted,
              );
            if (u.docChanged || correctedIn(u.state) !== correctedIn(u.startState))
              handlers.current.onCorrected?.(correctedIn(u.state), u.docChanged);
          }),
        ],
      }),
    });
    view.current = v;
    handlers.current.onCursor?.(1, counted);
    handlers.current.onView?.(v);
    handlers.current.onCorrected?.(correctedIn(v.state), false);
    const disown = ownText(v.dom, {
      text: () => v.state.doc.toString(),
      still: () => v.state.readOnly,
      at: (x, y) => v.posAtCoords({ x, y }, false),
      chosen: () => [v.state.selection.main.from, v.state.selection.main.to],
      choose(from, to) {
        v.dispatch({ selection: { anchor: from, head: to } });
        v.focus();
      },
      // whole lines are shown as they stand, their signs hidden or not
      places(from, to) {
        const [a, b] = [v.domAtPos(from), v.domAtPos(to)];
        const range = document.createRange();
        range.setStart(a.node, a.offset);
        range.setEnd(b.node, b.offset);
        return [...range.getClientRects()].filter((r) => r.width > 0);
      },
      frame: () => v.scrollDOM.getBoundingClientRect(),
      put(words, from, to) {
        const insert = v.state.toText(flat(words));
        v.dispatch({
          changes: { from, to, insert },
          selection: { anchor: from + insert.length },
          userEvent: "input.paste",
          scrollIntoView: true,
        });
        v.focus();
      },
      correct: handlers.current.onCorrect && ((from, to) => handlers.current.onCorrect?.(from, to)),
    });
    return () => {
      disown();
      leave(context.path, v.state);
      handlers.current.onView?.(null);
      v.destroy();
      view.current = null;
    };
  }, []);

  // A bar over the text comes or goes and moves its frame: the words stay where they are on the screen.
  // Only one that stands at its top, with nobody in it, is shown from its first line.
  const over = useRef<number | null>(null);
  useLayoutEffect(() => {
    const v = view.current;
    const [was, now] = [over.current, heightOver(host.current)];
    over.current = now;
    if (!v || was === null || now === null || Math.abs(now - was) < 1) return;
    if (v.scrollDOM.scrollTop === 0 && !v.dom.contains(document.activeElement)) return;
    // where a text from outside is still to be put in its place, that comes first
    v.coordsAtPos(v.viewport.from);
    v.scrollDOM.scrollTop += now - was;
  });
  // the window made larger or smaller is no bar
  useEffect(() => {
    if (!host.current) return;
    const seen = new ResizeObserver(() => {
      over.current = heightOver(host.current);
    });
    seen.observe(host.current);
    return () => seen.disconnect();
  }, []);

  // the marks, drawn anew when they change; a file opened with some shows the first of them
  const shownFirst = useRef(false);
  const marked = useRef({ wrote, changed });
  marked.current = { wrote, changed };
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: showMarks.of({ wrote, changed }) });
    if ((!wrote.length && !changed.length) || shownFirst.current || jump) return;
    shownFirst.current = true;
    const shown = v.state.doc.toString();
    // come while the note is open: the reader's place stands
    if (shown !== flat(text)) return;
    const at = [
      ...wrote.slice(0, 1).map((place) => (placeOf(linesOf(shown), place) ?? -1) + 1),
      ...changedIn(shown, changed).map((place) => Math.max(1, place.line)),
    ].filter((line) => line > 0);
    if (at.length)
      v.dispatch({
        effects: EditorView.scrollIntoView(v.state.doc.line(Math.min(...at)).from, { yMargin: 80 }),
      });
  }, [wrote, changed]);

  // a text from outside — read from disk, taken in — is laid over what is shown, where it differs
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const [shown, now] = [v.state.doc.toString(), flat(text)];
    if (shown === now) return;
    const changes = v.state.changes(replacing(shown, now));
    v.dispatch({
      annotations: fromFile.of(true),
      changes,
      // the line at the top of the view stays there: the editor alone sees to it only when its own height changes too
      effects: [showMarks.of(marked.current), v.scrollSnapshot().map(changes)].filter((e) => !!e),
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
