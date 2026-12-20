import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { linksIn, nameOf, relativeLink, resolve } from "@myux/kit";
import { type CSSProperties, useEffect, useRef } from "react";
import { wrap } from "./format";
import { type LinkContext, linkContext, liveView } from "./live";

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
};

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
        const insert = `[${nameOf(n)}](${relativeLink(path, n)})`;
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
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef(new Compartment());
  const known = useRef(new Compartment());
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
                wrap(v, "**");
                return true;
              },
            },
            {
              key: "Mod-i",
              run: (v) => {
                wrap(v, "*");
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
            if (u.docChanged) handlers.current.onText(u.state.doc.toString());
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

  // a text from outside — read from disk, taken in — replaces what is shown
  useEffect(() => {
    const v = view.current;
    if (!v || v.state.doc.toString() === text) return;
    const head = Math.min(v.state.selection.main.head, text.length);
    v.dispatch({
      changes: { from: 0, to: v.state.doc.length, insert: text },
      selection: { anchor: head },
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
    v.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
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
