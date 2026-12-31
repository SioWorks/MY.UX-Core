import { markdown } from "@codemirror/lang-markdown";
import { syntaxTree } from "@codemirror/language";
import { Facet, type Range } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { Strikethrough } from "@lezer/markdown";
import { type Link, linksIn, resolve } from "@myux/kit";

// THE LIVE VIEW: the note as it reads. Headings, bold, quotes and links show as
// what they are; their marks — #, **, >, [ ](…), [[ ]] — are hidden on every line
// but the one being written, where they stand, so nothing is ever out of reach.
// Away from the editor, every line reads clean.
// The text in the file is never changed by it: only how it is shown.

/**
 * What the editor knows about the notes around it: which note it is, every other, and whether it
 * is of the foundation, where `@` imports count. `partly`: there are more files than these, so a
 * link leading to none of them is not called missing.
 */
export type LinkContext = {
  path: string;
  notes: readonly string[];
  imports?: boolean;
  partly?: boolean;
};

export const linkContext = Facet.define<LinkContext, LinkContext>({
  combine: (values) => values[values.length - 1] ?? { path: "", notes: [] },
});

/** Markdown as a note is written in it: with words struck through, for which the toolbar has a button. */
export const noteLanguage = markdown({ extensions: Strikethrough });

const hidden = Decoration.replace({});

class Bullet extends WidgetType {
  override eq() {
    return true;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-md-bullet";
    span.textContent = "•";
    return span;
  }
}
const bullet = Decoration.replace({ widget: new Bullet() });

/** The link mark: a path or a name, there or not. */
function linkMark(kind: "path" | "name" | "import", found: boolean) {
  return Decoration.mark({ class: `cm-md-link ${kind}${found ? "" : " missing"}` });
}

/** The front of a note: `---`, what a program is told of it, `---`; looked for no further than this. */
const FRONT = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?=\n|$)/;
const FRONT_LIMIT = 5000;

/** What the live view draws over the lines in sight. */
export function decorate(
  view: Pick<EditorView, "state" | "hasFocus" | "visibleRanges">,
): DecorationSet {
  const { state } = view;
  const context = state.facet(linkContext);
  // the lines being written show their marks — only while the editor has the keys
  const writing = new Set<number>();
  for (const r of view.hasFocus ? state.selection.ranges : []) {
    const a = state.doc.lineAt(r.from).number;
    const b = state.doc.lineAt(r.to).number;
    for (let n = a; n <= b; n++) writing.add(n);
  }
  const out: Range<Decoration>[] = [];
  // what stands at a note's front between two lines of strokes, for programs to read, is no heading
  const front = FRONT.exec(state.doc.sliceString(0, FRONT_LIMIT))?.[0].length ?? 0;
  for (let pos = 0; pos < front; pos = state.doc.lineAt(pos).to + 1)
    out.push(Decoration.line({ class: "cm-md-front" }).range(state.doc.lineAt(pos).from));
  const leads = (link: Link) =>
    context.partly || resolve(context.path, link, context.notes) !== null;
  // line by line: a picture's tag may stand over several, and the editor stops where a line's end is
  // hidden; the line being written shows its part of it
  const hide = (from: number, to: number) => {
    for (let at = from; at < to; ) {
      const line = state.doc.lineAt(at);
      const end = Math.min(to, line.to);
      if (end > at && !writing.has(line.number)) out.push(hidden.range(at, end));
      at = line.to + 1;
    }
  };
  // a mark followed by its space goes with it: "# ", "> "
  const withSpace = (to: number) => (state.doc.sliceString(to, to + 1) === " " ? to + 1 : to);

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        if (node.to <= front && node.name !== "Document") return false;
        const line = state.doc.lineAt(node.from);
        const level = /^ATXHeading(\d)$/.exec(node.name)?.[1];
        if (level) out.push(Decoration.line({ class: `cm-md-h${level}` }).range(line.from));
        if (node.name === "Blockquote") {
          const last = state.doc.lineAt(node.to).number;
          for (let n = line.number; n <= last; n++) {
            out.push(Decoration.line({ class: "cm-md-quote" }).range(state.doc.line(n).from));
          }
        }
        if (writing.has(line.number)) return;
        switch (node.name) {
          case "HeaderMark":
            hide(node.from, withSpace(node.to));
            break;
          case "EmphasisMark":
          case "StrikethroughMark":
            hide(node.from, node.to);
            break;
          case "CodeMark":
            if (node.node.parent?.name === "InlineCode") hide(node.from, node.to);
            break;
          case "QuoteMark":
            hide(node.from, withSpace(node.to));
            break;
          case "ListMark":
            if (node.node.parent?.parent?.name === "BulletList") {
              out.push(bullet.range(node.from, withSpace(node.to)));
            }
            break;
          case "Image": {
            // a picture is not drawn here: what it shows stands in its place, in words
            const said = /^!\[([^\]]*)\]/.exec(state.doc.sliceString(node.from, node.to));
            if (!said) return false;
            const open = node.from + 2;
            const close = open + (said[1]?.length ?? 0);
            hide(node.from, open);
            if (close > open)
              out.push(Decoration.mark({ class: "cm-md-picture" }).range(open, close));
            hide(close, node.to);
            return false;
          }
          case "HTMLTag": {
            // a picture for light and for dark, as GitHub wants it written: its words, as above
            const tag = state.doc.sliceString(node.from, node.to);
            if (!/^<\/?(?:picture|source|img)\b/i.test(tag)) return;
            const said = /^<img\b[^>]*?\salt="([^"]+)"/i.exec(tag);
            if (!said?.[1]) return hide(node.from, node.to);
            const close = node.from + said[0].length - 1;
            const open = close - said[1].length;
            hide(node.from, open);
            out.push(Decoration.mark({ class: "cm-md-picture" }).range(open, close));
            hide(close, node.to);
            return;
          }
          case "Link": {
            const text = state.doc.sliceString(node.from, node.to);
            const link = linksIn(text)[0];
            if (link?.kind !== "path") return;
            const open = node.from + 1;
            const close = node.from + 1 + link.text.length;
            hide(node.from, open);
            if (close > open) {
              out.push(linkMark("path", leads(link)).range(open, close));
            }
            hide(close, node.to);
            return false;
          }
        }
      },
    });
    // names in double brackets, which markdown itself does not know; imports, in the foundation
    for (let pos = from; pos <= to; ) {
      const line = state.doc.lineAt(pos);
      for (const link of linksIn(line.text, context.imports)) {
        if (link.kind !== "import") continue;
        out.push(linkMark("import", leads(link)).range(line.from + link.from, line.from + link.to));
      }
      if (!writing.has(line.number)) {
        for (const link of linksIn(line.text)) {
          if (link.kind !== "name") continue;
          const start = line.from + link.from;
          const end = line.from + link.to;
          const raw = line.text.slice(link.from, link.to);
          const bar = raw.indexOf("|");
          // with no words after the bar, its name is shown: a mark over nothing stops the editor
          const named = bar < 0 || start + bar + 1 === end - 2;
          const shownFrom = named ? start + 2 : start + bar + 1;
          const shownTo = named && bar >= 0 ? start + bar : end - 2;
          hide(start, shownFrom);
          out.push(linkMark("name", leads(link)).range(shownFrom, shownTo));
          hide(shownTo, end);
        }
      }
      pos = line.to + 1;
    }
  }
  return Decoration.set(out, true);
}

/** The live view, as a plugin the editor switches on and off. */
export const liveView = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        update.focusChanged ||
        // a long note is read on in the background: its marks further down are known only then
        syntaxTree(update.startState) !== syntaxTree(update.state) ||
        update.startState.facet(linkContext) !== update.state.facet(linkContext)
      ) {
        this.decorations = decorate(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations },
);
