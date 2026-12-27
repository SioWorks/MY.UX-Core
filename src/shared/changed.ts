import { linesOf, placeOf, type WrittenPlace } from "./written";

// WHAT CHANGED OUTSIDE, made ready to be shown: the places where a note differs from how it was
// last seen, each told apart — added, changed, deleted — and where it stands in the note now. Two
// lines changed beside each other are two places: a line is held against the one it came from, by
// the words both have. Pure: the engine's marks and the Desk's drawing both build on it.

/** Added: nothing stood there. Deleted: nothing stands there now. Changed: one line, in other words. */
export type ChangeKind = "added" | "changed" | "deleted";

/** One place as it is shown: `line` counted from 1; for a deleted one, the line it stood under, 0 for the note's top. */
export type Changed = { kind: ChangeKind; line: number; was: string[]; put: string[] };

/** What a list of places says to the person: how many of what, `of` being what is counted, one and many. */
export type ToldChange = { kind: ChangeKind; line: number; many: number; of?: [string, string] };

const isBlank = (line: string | undefined) => !line?.trim();
const wordsOf = (line: string) => line.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** How much of one line is in another, 0 to 1. A long line that holds the whole of a short one was written on. */
export function likeness(a: string, b: string): number {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  if (!x.length || !y.length) return a.trim() === b.trim() ? 1 : 0;
  const left = new Map<string, number>();
  for (const w of x) left.set(w, (left.get(w) ?? 0) + 1);
  let both = 0;
  for (const w of y) {
    const n = left.get(w) ?? 0;
    if (!n) continue;
    both++;
    left.set(w, n - 1);
  }
  const least = Math.min(x.length, y.length);
  // however short it was: a line that begins with the whole of it
  const begins = x.slice(0, least).every((w, i) => w === y[i]);
  const written = begins || (least > 2 && both / least >= 0.7) ? (both / least) * 0.9 : 0;
  return Math.max((2 * both) / (x.length + y.length), written);
}

/** From here on two lines are one, in other words. */
const SAME_LINE = 0.5;
/** More pairs of lines than this are not held against each other. */
const PAIRS = 10_000;

/** Which old line became which new one, in order: the pairs that are most alike together. */
function pairsOf(was: readonly string[], put: readonly string[]): [number, number][] {
  const [n, m] = [was.length, put.length];
  if (n * m > PAIRS) return [];
  const wide = m + 1;
  const best = new Float64Array((n + 1) * wide);
  const like = new Float64Array(n * m);
  const at = (i: number, j: number) => best[i * wide + j] ?? 0;
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const alike = likeness(was[i] ?? "", put[j] ?? "");
      like[i * m + j] = alike;
      const together = alike >= SAME_LINE ? alike + at(i + 1, j + 1) : 0;
      best[i * wide + j] = Math.max(together, at(i + 1, j), at(i, j + 1));
    }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    const alike = like[i * m + j] ?? 0;
    if (alike >= SAME_LINE && at(i, j) === alike + at(i + 1, j + 1)) pairs.push([i++, j++]);
    else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return pairs;
}

/** The lines without the blank ones at either end; `cut`, how many went at the start. */
function trimmed(lines: string[]): { lines: string[]; cut: number } {
  let from = 0;
  let to = lines.length;
  while (from < to && isBlank(lines[from])) from++;
  while (to > from && isBlank(lines[to - 1])) to--;
  return { lines: lines.slice(from, to), cut: from };
}

/** The line this one stands under, counted from 1: the nearest to where it is looked for; 0, the note's top; null, it is not there any more. */
function underWhich(lines: readonly string[], place: WrittenPlace): number | null {
  if (place.above === null) return 0;
  let found: number | null = null;
  for (const [i, line] of lines.entries())
    if (
      line === place.above &&
      (found === null || Math.abs(i + 1 - place.line) <= Math.abs(found - place.line))
    )
      found = i + 1;
  return found;
}

/** Every place of these marks as it stands in the text now, in order; one that is not there any more as it was is left out. */
export function changedIn(text: string, places: readonly WrittenPlace[]): Changed[] {
  const lines = linesOf(text);
  const out: Changed[] = [];
  for (const place of places) {
    if (!place.put.length) {
      const under = underWhich(lines, place);
      if (under !== null) out.push({ kind: "deleted", line: under, was: place.was, put: [] });
      continue;
    }
    const at = placeOf(lines, place);
    if (at === null) continue;
    /** The last line that says something before this one of the new ones: what a deleted line stood under. */
    const above = (j: number) => {
      let i = at + j - 1;
      while (i >= 0 && isBlank(lines[i])) i--;
      return i + 1;
    };
    let [i, j] = [0, 0];
    for (const [a, b] of [
      ...pairsOf(place.was, place.put),
      [place.was.length, place.put.length] as [number, number],
    ]) {
      const gone = trimmed(place.was.slice(i, a)).lines;
      if (gone.length) out.push({ kind: "deleted", line: above(j), was: gone, put: [] });
      const more = trimmed(place.put.slice(j, b));
      if (more.lines.length)
        out.push({ kind: "added", line: at + j + more.cut + 1, was: [], put: more.lines });
      const [old, now] = [place.was[a], place.put[b]];
      if (old !== undefined && now !== undefined && old !== now)
        out.push({ kind: "changed", line: at + b + 1, was: [old], put: [now] });
      [i, j] = [a + 1, b + 1];
    }
  }
  return out.sort((x, y) => x.line - y.line);
}

/** The places of a note as they are told: line by line. */
export const toldLines = (changed: readonly Changed[]): ToldChange[] =>
  changed.map(({ kind, line, was, put }) => ({
    kind,
    line,
    many: (kind === "deleted" ? was : put).filter((l) => !isBlank(l)).length,
  }));

const KINDS: ChangeKind[] = ["added", "changed", "deleted"];

/** In words, by kind: "2 lines added", "1 changed", "1 deleted"; what is counted is named once, or each time where it differs. */
export function tellChanges(told: readonly ToldChange[]): { kind: ChangeKind; words: string }[] {
  const out: { kind: ChangeKind; words: string }[] = [];
  let named = false;
  for (const kind of KINDS) {
    const groups = new Map<string, { many: number; of?: [string, string] }>();
    for (const one of told) {
      if (one.kind !== kind) continue;
      const group = groups.get(one.of?.[0] ?? "") ?? { many: 0, of: one.of };
      group.many += one.many;
      groups.set(one.of?.[0] ?? "", group);
    }
    for (const { many, of } of groups.values()) {
      const name = of ?? (named ? null : (["line", "lines"] as const));
      if (!of) named = true;
      out.push({
        kind,
        words: `${many.toLocaleString()} ${name ? `${name[many === 1 ? 0 : 1]} ` : ""}${kind}`,
      });
    }
  }
  return out;
}
