import { type Range, StateEffect, StateField, type Text } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { changedIn, linesOf, linksIn, piecesBetween, placeOf, type WrittenPlace } from "@myux/kit";

// THE MARKS in the file, of two kinds. A line MY.UX wrote by itself carries a line down its side,
// in the look's own colour, until it is accepted. What changed from outside since the note was last
// seen is marked in the three colours of a change — added, changed, deleted — while the note is
// open. What stood there before is shown struck through: in the line itself where only words
// changed, under the line it stood under where it is gone. All of it is drawn over the note and is
// never part of its text. Typed into, a mark stays on its line.

export type Marked = { wrote: readonly WrittenPlace[]; changed: readonly WrittenPlace[] };

/** Draws these marks over the text as it stands now. */
export const showMarks = StateEffect.define<Marked>();

/** What stood there before. Outside's words are drawn by the style, not written into the page: chosen and copied, only the note's own words come along. */
class Struck extends WidgetType {
  constructor(
    readonly lines: readonly string[],
    readonly whole: boolean,
    readonly outside: boolean,
  ) {
    super();
  }
  override eq(other: Struck) {
    return (
      other.whole === this.whole &&
      other.outside === this.outside &&
      other.lines.join("\n") === this.lines.join("\n")
    );
  }
  toDOM() {
    const kind = this.outside ? "changed" : "wrote";
    const box = document.createElement(this.whole ? "div" : "span");
    box.className = this.whole ? `cm-${kind}-out` : `cm-${kind}-was`;
    for (const line of this.lines) {
      const row = box.appendChild(document.createElement(this.whole ? "div" : "span"));
      const old = row.appendChild(document.createElement("del"));
      if (!this.outside) {
        old.textContent = line || " ";
        continue;
      }
      const read = asRead(line);
      const words = read.replace(POINT, "");
      if (words !== read) row.classList.add("point");
      old.dataset.was = line || " ";
      old.dataset.read = words || " ";
    }
    return box;
  }
}

/** A list's dash: the live view draws a point for it, which is not struck through. */
const POINT = /^\s*[-*+] /;
/** A line as the live view reads it: no signs for a heading, a link, a word in bold. */
const asRead = (line: string) =>
  line
    .replace(/^#{1,6} /, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, "$2");

const WORD = /[\p{L}\p{N}]/u;

/** Where two forms of a line differ, out to whole words and whole links: from where, and how much of the end is the same. */
function differing(was: string, put: string): { from: number; tail: number } {
  const least = Math.min(was.length, put.length);
  let from = 0;
  while (from < least && was[from] === put[from]) from++;
  let tail = 0;
  while (tail < least - from && was[was.length - 1 - tail] === put[put.length - 1 - tail]) tail++;
  while (from > 0 && WORD.test(put[from - 1] ?? "")) from--;
  while (tail > 0 && WORD.test(put[put.length - tail] ?? "")) tail--;
  for (const text of [was, put, was])
    for (const link of linksIn(text, true)) {
      if (link.to <= from || link.from >= text.length - tail) continue;
      from = Math.min(from, link.from);
      tail = Math.min(tail, text.length - link.to);
    }
  return { from, tail };
}

const struck = (old: readonly string[], whole: boolean, outside: boolean, side: number) =>
  Decoration.widget({ widget: new Struck(old, whole, outside), block: whole, side });

function drawWrote(doc: Text, places: readonly WrittenPlace[]): Range<Decoration>[] {
  const lines = linesOf(doc.toString());
  const out: Range<Decoration>[] = [];
  for (const place of places) {
    const at = placeOf(lines, place);
    if (at === null) continue;
    const first = doc.line(at + 1);
    if (!place.put.length) {
      // at the note's very end it stands under the last line, else before the one it stood before
      if (first.text === place.above) out.push(struck(place.was, true, false, 1).range(first.to));
      else out.push(struck(place.was, true, false, -1).range(first.from));
      continue;
    }
    const each = place.was.length === place.put.length;
    if (place.was.length && !each) out.push(struck(place.was, true, false, -1).range(first.from));
    place.put.forEach((now, k) => {
      const line = doc.line(at + 1 + k);
      out.push(Decoration.line({ class: "cm-wrote" }).range(line.from));
      const old = each ? place.was[k] : undefined;
      if (old === undefined) return;
      const { from, tail } = differing(old, now);
      const before = old.slice(from, old.length - tail).trim();
      if (before) out.push(struck([before], false, false, -1).range(line.from + from));
      if (from < now.length - tail)
        out.push(
          Decoration.mark({ class: "cm-wrote-now" }).range(
            line.from + from,
            line.from + now.length - tail,
          ),
        );
    });
  }
  return out;
}

function drawChanged(doc: Text, places: readonly WrittenPlace[]): Range<Decoration>[] {
  const out: Range<Decoration>[] = [];
  for (const { kind, line: n, was, put } of changedIn(doc.toString(), places)) {
    if (kind === "deleted") {
      out.push(
        n ? struck(was, true, true, 1).range(doc.line(n).to) : struck(was, true, true, -1).range(0),
      );
      continue;
    }
    put.forEach((now, k) => {
      const line = doc.line(n + k);
      out.push(Decoration.line({ class: `cm-changed ${kind}` }).range(line.from));
      const [old] = was;
      if (kind !== "changed" || old === undefined) return;
      // word by word: a sentence changed in a long paragraph is that sentence, not the paragraph
      let at = line.from;
      for (const piece of piecesBetween(old, now)) {
        const end = at + piece.is.length;
        if (piece.changed) {
          const lead = piece.is.length - piece.is.trimStart().length;
          if (piece.was.trim())
            out.push(struck([piece.was.trim()], false, true, -1).range(at + lead));
          const [from, to] = [at + lead, end - (piece.is.length - piece.is.trimEnd().length)];
          if (from < to) out.push(Decoration.mark({ class: "cm-changed-now" }).range(from, to));
        }
        at = end;
      }
    });
  }
  return out;
}

export const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(shown, tr) {
    for (const effect of tr.effects)
      if (effect.is(showMarks)) {
        const { wrote, changed } = effect.value;
        const { doc } = tr.state;
        return Decoration.set([...drawWrote(doc, wrote), ...drawChanged(doc, changed)], true);
      }
    return tr.docChanged ? shown.map(tr.changes) : shown;
  },
  provide: (field) => EditorView.decorations.from(field),
});
