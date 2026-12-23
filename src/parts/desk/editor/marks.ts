import { type Range, StateEffect, StateField, type Text } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { linesOf, linksIn, placeOf, type WrittenPlace } from "@myux/kit";

// THE MARKS in the file: a line MY.UX wrote carries a line down its side; what stood there
// before is shown struck through — in the line itself where only a word or a link changed. They
// are drawn over the note and are never part of its text. Typed into, a mark stays on its line.

/** Draws these marks over the text as it stands now. */
export const showMarks = StateEffect.define<readonly WrittenPlace[]>();

class Struck extends WidgetType {
  constructor(
    readonly lines: readonly string[],
    readonly whole: boolean,
  ) {
    super();
  }
  override eq(other: Struck) {
    return other.whole === this.whole && other.lines.join("\n") === this.lines.join("\n");
  }
  toDOM() {
    const box = document.createElement(this.whole ? "div" : "span");
    box.className = this.whole ? "cm-wrote-out" : "cm-wrote-was";
    for (const line of this.lines) {
      const old = box.appendChild(document.createElement("del"));
      old.textContent = line || " ";
    }
    return box;
  }
}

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

function draw(doc: Text, places: readonly WrittenPlace[]): DecorationSet {
  const lines = linesOf(doc.toString());
  const out: Range<Decoration>[] = [];
  const struck = (old: readonly string[], at: number, side: number) =>
    out.push(Decoration.widget({ widget: new Struck(old, true), block: true, side }).range(at));
  for (const place of places) {
    const at = placeOf(lines, place);
    if (at === null) continue;
    const first = doc.line(at + 1);
    if (!place.put.length) {
      // at the note's very end it stands under the last line, else before the one it stood before
      if (first.text === place.above) struck(place.was, first.to, 1);
      else struck(place.was, first.from, -1);
      continue;
    }
    const each = place.was.length === place.put.length;
    if (place.was.length && !each) struck(place.was, first.from, -1);
    place.put.forEach((now, k) => {
      const line = doc.line(at + 1 + k);
      out.push(Decoration.line({ class: "cm-wrote" }).range(line.from));
      const old = each ? place.was[k] : undefined;
      if (old === undefined) return;
      const { from, tail } = differing(old, now);
      const before = old.slice(from, old.length - tail).trim();
      if (before)
        out.push(
          Decoration.widget({ widget: new Struck([before], false), side: -1 }).range(
            line.from + from,
          ),
        );
      if (from < now.length - tail)
        out.push(
          Decoration.mark({ class: "cm-wrote-now" }).range(
            line.from + from,
            line.from + now.length - tail,
          ),
        );
    });
  }
  return Decoration.set(out, true);
}

export const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(shown, tr) {
    for (const effect of tr.effects)
      if (effect.is(showMarks)) return draw(tr.state.doc, effect.value);
    return tr.docChanged ? shown.map(tr.changes) : shown;
  },
  provide: (field) => EditorView.decorations.from(field),
});
