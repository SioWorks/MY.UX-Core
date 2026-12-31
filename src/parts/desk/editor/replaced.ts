import type { ChangeSpec } from "@codemirror/state";
import { stepsBetween } from "@myux/kit";

// A TEXT FROM OUTSIDE, laid over the one that is shown: only the lines that differ are written, so
// the cursor, what is in sight and the marks of a correction stay where they stand in the text.

/** The changes that make one text the other, both with the editor's own line ends. */
export function replacing(shown: string, now: string): ChangeSpec[] {
  const [a, b] = [shown.split("\n"), now.split("\n")];
  /** Where each line begins; one more, for a line after the last. */
  const begins = [0];
  for (const line of a) begins.push((begins.at(-1) ?? 0) + line.length + 1);
  const at = (line: number) => begins[line] ?? 0;
  return stepsBetween(a, b).map((s) => {
    const lines = b.slice(s.at, s.end);
    if (s.from === 0 && s.to === a.length) return narrowed(shown, 0, shown.length, now);
    // a line goes with the line end before it; at the top, with the one after it
    return s.from === 0
      ? narrowed(shown, 0, at(s.to), lines.map((line) => `${line}\n`).join(""))
      : narrowed(shown, at(s.from) - 1, at(s.to) - 1, lines.map((line) => `\n${line}`).join(""));
  });
}

/** Without the letters both begin and end with: written on elsewhere in a line, the cursor in it stays. */
function narrowed(shown: string, from: number, to: number, insert: string): ChangeSpec {
  const least = Math.min(to - from, insert.length);
  let start = 0;
  while (start < least && shown[from + start] === insert[start]) start++;
  let end = 0;
  while (end < least - start && shown[to - 1 - end] === insert[insert.length - 1 - end]) end++;
  return { from: from + start, to: to - end, insert: insert.slice(start, insert.length - end) };
}
