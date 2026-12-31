// WHAT MY.UX WROTE BY ITSELF, and nobody has accepted yet: the line a module brings, a link
// mended after a rename, a line taken out. Kept line by line — what stands there now, what stood
// there before, and why — so that a file can show exactly what changed and where, until the
// person accepts it. What the person types is theirs and is never marked; typed into a marked
// line, the mark goes with the line.

/** One place MY.UX wrote in a file. */
export type WrittenPlace = {
  /** The line it stood on when it was written, counted from 0: where to look first. */
  line: number;
  /** The lines that stood there before; none, when something was added. */
  was: string[];
  /** The lines that stand there now; none, when something was taken out. */
  put: string[];
  /** The nearest line above that says something: where a thing taken out is found again. */
  above: string | null;
  /** Why, in a few words: "Session logs added". */
  why: string;
};

/** A file MY.UX wrote in: every place, or — `made` says why — the file whole. */
export type Written = { path: string; made: string | null; places: WrittenPlace[] };

/** What is kept of one file. */
export type Marks = Omit<Written, "path">;

export const linesOf = (text: string) => text.split(/\r?\n/);
const isBlank = (line: string | undefined) => !line?.trim();
const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((line, i) => line === b[i]);

/** Lines `from` up to `to` of one text became lines `at` up to `end` of the other. */
type Step = { from: number; to: number; at: number; end: number };

/** Beyond this many pairs of lines, a text is first cut at the lines that stand once in both. */
const PAIRS = 1_000_000;

/** A stretch of both texts: lines `from` up to `to` of one, `at` up to `end` of the other. */
type Stretch = Step;
type Pair = [number, number];

/** The longest run of lines both have in a stretch, in order. */
function longestRun(a: readonly string[], b: readonly string[], s: Stretch): Pair[] {
  const [n, m] = [s.to - s.from, s.end - s.at];
  const wide = m + 1;
  const long = new Uint32Array((n + 1) * wide);
  const at = (i: number, j: number) => long[i * wide + j] ?? 0;
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      long[i * wide + j] =
        a[s.from + i] === b[s.at + j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  const run: Pair[] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[s.from + i] === b[s.at + j]) run.push([s.from + i++, s.at + j++]);
    else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return run;
}

/** The lines that stand exactly once in both, as many as keep their order: they are the same line, whatever came between. */
function anchors(a: readonly string[], b: readonly string[], s: Stretch): Pair[] {
  /** Where a line stands in a stretch; null, when it stands there more than once. */
  const once = (lines: readonly string[], from: number, to: number) => {
    const where = new Map<string, number | null>();
    for (let i = from; i < to; i++) {
      const line = lines[i] ?? "";
      if (!isBlank(line)) where.set(line, where.has(line) ? null : i);
    }
    return where;
  };
  const there = once(b, s.at, s.end);
  const both: Pair[] = [];
  for (const [line, i] of once(a, s.from, s.to)) {
    const j = there.get(line);
    if (i !== null && j !== null && j !== undefined) both.push([i, j]);
  }
  // the longest of them that goes forward in both: each is laid on the lowest pile it fits
  const piles: number[] = [];
  const under = new Int32Array(both.length).fill(-1);
  both.forEach(([, j], k) => {
    let [low, high] = [0, piles.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((both[piles[middle] ?? 0]?.[1] ?? 0) < j) low = middle + 1;
      else high = middle;
    }
    if (low > 0) under[k] = piles[low - 1] ?? -1;
    piles[low] = k;
  });
  const run: Pair[] = [];
  for (let k = piles.at(-1) ?? -1; k >= 0; k = under[k] ?? -1) {
    const pair = both[k];
    if (pair) run.push(pair);
  }
  return run.reverse();
}

/** The lines kept in a stretch, as pairs, in order. */
function keptIn(a: readonly string[], b: readonly string[], s: Stretch): Pair[] {
  let { from, to, at, end } = s;
  const top: Pair[] = [];
  while (from < to && at < end && a[from] === b[at]) top.push([from++, at++]);
  const foot: Pair[] = [];
  while (from < to && at < end && a[to - 1] === b[end - 1]) foot.push([--to, --end]);
  foot.reverse();
  const middle: Pair[] = [];
  if (from < to && at < end) {
    const rest = { from, to, at, end };
    if ((to - from) * (end - at) <= PAIRS) middle.push(...longestRun(a, b, rest));
    else {
      const fixed = anchors(a, b, rest);
      if (fixed.length)
        for (const [i, j] of [...fixed, [to, end] as Pair]) {
          middle.push(...keptIn(a, b, { from, to: i, at, end: j }));
          if (i < to) middle.push([i, j]);
          [from, at] = [i + 1, j + 1];
        }
      else if (to - from === end - at)
        for (let i = 0; i < to - from; i++)
          if (a[from + i] === b[at + i]) middle.push([from + i, at + i]);
    }
  }
  return [...top, ...middle, ...foot];
}

/** What differs between two texts, line by line: only what changed, in order. */
export function stepsBetween(a: readonly string[], b: readonly string[]): Step[] {
  const steps: Step[] = [];
  let [from, at] = [0, 0];
  // every gap between two lines that are kept is a step
  const kept = keptIn(a, b, { from: 0, to: a.length, at: 0, end: b.length });
  for (const [i, j] of [...kept, [a.length, b.length] as Pair]) {
    if (i > from || j > at) steps.push({ from, to: i, at, end: j });
    [from, at] = [i + 1, j + 1];
  }
  return steps;
}

const aboveOf = (lines: readonly string[], line: number): string | null => {
  for (let i = Math.min(line, lines.length) - 1; i >= 0; i--)
    if (!isBlank(lines[i])) return lines[i] ?? null;
  return null;
};

/** The one of these places nearest to a line, or null when there is none. */
const nearest = (places: number[], line: number): number | null =>
  places.reduce<number | null>(
    (best, p) => (best === null || Math.abs(p - line) < Math.abs(best - line) ? p : best),
    null,
  );

/**
 * Where a place stands in a text, as a line counted from 0: the line it was put on, or the one
 * something taken out stood before. Null when it is not there any more as it was written.
 */
export function placeOf(lines: readonly string[], place: WrittenPlace): number | null {
  const found: number[] = [];
  if (place.put.length) {
    for (let i = 0; i + place.put.length <= lines.length; i++)
      if (place.put.every((line, k) => lines[i + k] === line)) found.push(i);
    return nearest(found, place.line);
  }
  const after = (i: number) => {
    while (i < lines.length - 1 && isBlank(lines[i])) i++;
    return Math.min(i, lines.length - 1);
  };
  if (place.above === null) return after(0);
  for (let i = 0; i < lines.length; i++) if (lines[i] === place.above) found.push(after(i + 1));
  return nearest(found, place.line);
}

/** The lines without the blank ones at either end, and how many went at the start. */
export function trimmed(lines: string[]): { lines: string[]; cut: number } {
  let from = 0;
  let to = lines.length;
  while (from < to && isBlank(lines[from])) from++;
  while (to > from && isBlank(lines[to - 1])) to--;
  return { lines: lines.slice(from, to), cut: from };
}

/** A place as the person's own typing leaves it: moved along, its words changed, or gone. */
function followed(
  place: WrittenPlace,
  before: readonly string[],
  after: readonly string[],
  steps: readonly Step[],
): WrittenPlace | null {
  const at = placeOf(before, place);
  // changed from outside before this: it is looked for as it was written, as before
  if (at === null) return place;
  const moved = (line: number) => {
    let by = 0;
    for (const s of steps) {
      if (line < s.from) break;
      if (line < s.to) return Math.min(s.at + line - s.from, s.end);
      by = s.end - s.to;
    }
    return line + by;
  };
  const line = moved(at);
  if (!place.put.length) {
    // what was taken out stands there again: nothing is changed any more
    const back = placeOf(after, { ...place, put: place.was, line });
    if (back !== null && placeOf(before, { ...place, put: place.was }) === null) return null;
    return { ...place, line, above: aboveOf(after, line) };
  }
  const still = placeOf(after, { ...place, line });
  if (still !== null) return { ...place, line: still, above: aboveOf(after, still) };
  const step = steps.find((s) => at < s.to && at + place.put.length > s.from);
  const now = trimmed(after.slice(line, Math.min(line + place.put.length, step?.end ?? line)));
  if (!now.lines.length) return null;
  return { ...place, line: line + now.cut, put: now.lines, above: aboveOf(after, line) };
}

const orNone = (marks: Marks): Marks | null =>
  marks.made !== null || marks.places.length ? marks : null;

/** The marks of a file made anew by the person: the places whose words still stand in it. */
export function standingIn(marks: Marks, text: string): Marks | null {
  const lines = linesOf(text);
  return orNone({
    made: null,
    places: marks.places.filter((p) => p.put.length > 0 && placeOf(lines, p) !== null),
  });
}

/** The marks of a file after the person saved it. */
export function typedIn(marks: Marks, before: string, after: string): Marks | null {
  if (marks.made !== null || before === after) return marks;
  const a = linesOf(before);
  const b = linesOf(after);
  const steps = stepsBetween(a, b);
  return orNone({
    made: null,
    places: marks.places.flatMap((p) => followed(p, a, b, steps) ?? []),
  });
}

/**
 * The marks of a file after MY.UX wrote it: those it had, and what is new. `before` is null for
 * a file made. What MY.UX put there and takes out again, never accepted, leaves no mark: the
 * file stands as the person knows it.
 */
export function wroteIn(
  marks: Marks | null,
  before: string | null,
  after: string,
  why: string,
): Marks | null {
  if (before === null) return { made: why, places: [] };
  if (marks && marks.made !== null) return marks;
  const a = linesOf(before);
  const b = linesOf(after);
  const steps = stepsBetween(a, b);
  const fresh = steps.flatMap((s) => {
    const was = trimmed(a.slice(s.from, s.to));
    const put = trimmed(b.slice(s.at, s.end));
    if (!was.lines.length && !put.lines.length) return [];
    const line = s.at + (put.lines.length ? put.cut : 0);
    const stood = s.from + was.cut;
    return [{ stood, was: was.lines, put: put.lines, line, above: aboveOf(b, line), why }];
  });
  const places: WrittenPlace[] = [];
  for (const old of marks?.places ?? []) {
    const at = placeOf(a, old);
    // its own line written once more: one change, from what stood there first
    const again = old.put.length
      ? fresh.findIndex((f) => f.stood === at && same(f.was, old.put))
      : -1;
    if (again >= 0) {
      const [now] = fresh.splice(again, 1);
      if (now && !same(old.was, now.put)) {
        const { stood: _, ...place } = now;
        places.push({ ...place, was: old.was });
      }
      continue;
    }
    const kept = followed(old, a, b, steps);
    if (kept) places.push(kept);
    else if (!old.put.length) {
      // what was taken out, put back where it stood: the file is as the person knows it
      const back = fresh.findIndex(
        (f) => !f.was.length && same(f.put, old.was) && f.above === old.above,
      );
      if (back >= 0) fresh.splice(back, 1);
    }
  }
  for (const { stood: _, ...place } of fresh) places.push(place);
  return orNone({ made: null, places: places.sort((x, y) => x.line - y.line) });
}

/** How many lines MY.UX added, took out and changed in a file. */
export function tallyOf(marks: Marks): { added: number; out: number; changed: number } {
  const tally = { added: 0, out: 0, changed: 0 };
  const said = (lines: string[]) => lines.filter((l) => !isBlank(l)).length;
  for (const { was, put } of marks.places) {
    if (!was.length) tally.added += said(put);
    else if (!put.length) tally.out += said(was);
    else tally.changed += said(put);
  }
  return tally;
}
