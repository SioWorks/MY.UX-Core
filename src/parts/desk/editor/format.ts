import { type ChangeSpec, EditorSelection } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

// FORMATTING, done to the markdown itself — the file stays plain text that any
// editor, git and an AI read the same. A mark already there is taken off, not
// doubled: a second press undoes the first.

export const HEADINGS = /^#{1,6} /;
export const LISTS = /^(?:[-*+]|\d+\.) /;
export const QUOTE = /^> /;

/** Whether a mark stands on both sides. Bold and cursive share the asterisk: one is cursive, two are bold, three are both. */
export function stands(mark: string, before: string, after: string): boolean {
  if (!mark.startsWith("*")) return before.endsWith(mark) && after.startsWith(mark);
  const stars = Math.min(
    /\*{0,3}$/.exec(before)?.[0].length ?? 0,
    /^\*{0,3}/.exec(after)?.[0].length ?? 0,
  );
  return mark === "**" ? stars >= 2 : stars % 2 === 1;
}

/** Wraps each selection in a mark — **, *, ~~, ` — or takes it off where it is. */
export function wrap(view: EditorView, mark: string): void {
  const { state } = view;
  view.dispatch(
    state.changeByRange((range) => {
      const before = state.sliceDoc(Math.max(0, range.from - 3), range.from);
      const after = state.sliceDoc(range.to, range.to + 3);
      if (stands(mark, before, after)) {
        return {
          changes: [
            { from: range.from - mark.length, to: range.from },
            { from: range.to, to: range.to + mark.length },
          ],
          range: EditorSelection.range(range.from - mark.length, range.to - mark.length),
        };
      }
      return {
        changes: [
          { from: range.from, insert: mark },
          { from: range.to, insert: mark },
        ],
        range: EditorSelection.range(range.from + mark.length, range.to + mark.length),
      };
    }),
  );
  view.focus();
}

/** Starts each selected line with a mark — a heading, a list, a quote — or takes it off; one of its family is replaced. */
export function prefix(view: EditorView, mark: string, family: RegExp): void {
  const { state } = view;
  const changes: ChangeSpec[] = [];
  const done = new Set<number>();
  for (const range of state.selection.ranges) {
    for (let pos = range.from; pos <= range.to; ) {
      const line = state.doc.lineAt(pos);
      if (!done.has(line.number)) {
        done.add(line.number);
        const had = family.exec(line.text);
        if (line.text.startsWith(mark)) {
          changes.push({ from: line.from, to: line.from + mark.length, insert: "" });
        } else if (had) {
          changes.push({ from: line.from, to: line.from + had[0].length, insert: mark });
        } else {
          changes.push({ from: line.from, insert: mark });
        }
      }
      pos = line.to + 1;
    }
  }
  view.dispatch({ changes });
  view.focus();
}

/** A rule across the page, under the line the cursor is on. */
export function rule(view: EditorView): void {
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  const insert = `${line.text ? "\n\n" : "\n"}---\n`;
  view.dispatch({
    changes: { from: line.to, insert },
    selection: { anchor: line.to + insert.length },
  });
  view.focus();
}
