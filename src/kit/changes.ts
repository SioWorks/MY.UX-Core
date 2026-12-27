import type { Piece } from "../shared/pieces";

// WHAT A CORRECTION CHANGED, word by word: each change marked where it stands in the text now —
// kept in step while the person goes on writing — and the way back to their own words. Pure: the
// page draws it, the checks test it.

/** A place that was corrected, in the text as it stands now, and the person's own words there. */
export type Mark = { from: number; to: number; was: string };
export type Corrected = { text: string; marks: Mark[] };

export function marksOf(pieces: Piece[]): Corrected {
  let text = "";
  const marks: Mark[] = [];
  for (const { was, is, changed } of pieces) {
    if (changed) marks.push({ from: text.length, to: text.length + is.length, was });
    text += is;
  }
  return { text, marks };
}

/** After another correction, of all of it or of a part: the places it changed, and those marked before that it left alone. */
export function markedAgain(had: Corrected | null, pieces: Piece[]): Corrected {
  const now = marksOf(pieces);
  if (!had) return now;
  let was = 0;
  const changes: { from: number; to: number; by: number }[] = [];
  for (const p of pieces) {
    if (p.changed)
      changes.push({ from: was, to: was + p.was.length, by: p.is.length - p.was.length });
    was += p.was.length;
  }
  const stood = had.marks.flatMap((m) => {
    if (changes.some((c) => c.from < m.to && c.to > m.from)) return [];
    const by = changes.reduce((sum, c) => (c.to <= m.from ? sum + c.by : sum), 0);
    return [{ ...m, from: m.from + by, to: m.to + by }];
  });
  return { text: now.text, marks: [...stood, ...now.marks].sort((a, b) => a.from - b.from) };
}

/** The marks in step with the text as it was written on: those written into go, those after move along. */
export function movedTo({ text, marks }: Corrected, now: string): Corrected | null {
  if (now === text) return { text, marks };
  let start = 0;
  while (start < text.length && start < now.length && text[start] === now[start]) start++;
  let end = 0;
  while (
    end < text.length - start &&
    end < now.length - start &&
    text[text.length - 1 - end] === now[now.length - 1 - end]
  )
    end++;
  const last = text.length - end;
  const by = now.length - text.length;
  const moved = marks.flatMap((m) => {
    if (m.to <= start) return [m];
    return m.from >= last ? [{ ...m, from: m.from + by, to: m.to + by }] : [];
  });
  return moved.length ? { text: now, marks: moved } : null;
}

/** The person's own words again at every mark; what they wrote since stands. */
export function putBack({ text, marks }: Corrected): string {
  let out = "";
  let at = 0;
  for (const { from, to, was } of marks) {
    out += text.slice(at, from) + was;
    at = to;
  }
  return out + text.slice(at);
}
