// TWO TEXTS, WORD BY WORD: as pieces that stand and pieces that changed. For a prompt corrected,
// and for a line of a file written anew. Pure: nothing here knows where the texts come from.

/** Words, single marks and runs of space: a comma added is a change of its own. */
const TOKEN = /\s+|[\p{L}\p{N}_'’-]+|[^\s\p{L}\p{N}_'’-]/gu;
export const tokensIn = (text: string): string[] => text.match(TOKEN) ?? [];

/** One token that stands, or one place that changed: what was there, what is there now. */
export type Piece = { was: string; is: string; changed: boolean };

/** Two texts this long, their tokens multiplied, are still compared word by word: every text Correct sends, short of one of single marks. */
const MOST = 64_000_000;

/** Both texts as pieces, in order: all that `was` joined is the first text, all that `is` the second. */
export function piecesBetween(first: string, second: string): Piece[] {
  const a = tokensIn(first);
  const b = tokensIn(second);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  const x = a.slice(start, a.length - end);
  const y = b.slice(start, b.length - end);

  const pieces: Piece[] = [];
  const same = (t: string) => pieces.push({ was: t, is: t, changed: false });
  const change = (was: string, is: string) => {
    const last = pieces.at(-1);
    if (last?.changed) {
      last.was += was;
      last.is += is;
    } else pieces.push({ was, is, changed: true });
  };

  a.slice(0, start).forEach(same);
  if (x.length * y.length > MOST) change(x.join(""), y.join(""));
  else {
    // the longest run of tokens both share, from every place on
    const width = y.length + 1;
    const long = new Uint16Array((x.length + 1) * width);
    const at = (i: number, j: number) => long[i * width + j] ?? 0;
    for (let i = x.length - 1; i >= 0; i--)
      for (let j = y.length - 1; j >= 0; j--)
        long[i * width + j] =
          x[i] === y[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      const [was, is] = [x[i], y[j]];
      if (was !== undefined && was === is) {
        same(was);
        i++;
        j++;
      } else if (is === undefined || (was !== undefined && at(i + 1, j) >= at(i, j + 1))) {
        change(was ?? "", "");
        i++;
      } else {
        change("", is);
        j++;
      }
    }
  }
  a.slice(a.length - end).forEach(same);
  return whole(pieces);
}

/** A word taken out leaves nothing to point at: the word before it — the first, the word after — joins the change. */
function whole(pieces: Piece[]): Piece[] {
  const out: Piece[] = [];
  const queue = [...pieces];
  for (let piece = queue.shift(); piece; piece = queue.shift()) {
    if (!piece.changed || piece.is.trim()) {
      out.push(piece);
      continue;
    }
    let { was, is } = piece;
    while (!is.trim() && out.length) {
      const before = out.pop();
      was = `${before?.was}${was}`;
      is = `${before?.is}${is}`;
    }
    while (!is.trim() && queue.length) {
      const after = queue.shift();
      was += after?.was;
      is += after?.is;
    }
    // the space both end with is no part of the change
    const space = is.match(/\s+$/)?.[0] ?? "";
    const peeled = is.trim() && space && was.endsWith(space) ? space : "";
    out.push({
      was: was.slice(0, was.length - peeled.length),
      is: is.slice(0, is.length - peeled.length),
      changed: true,
    });
    if (peeled) out.push({ was: peeled, is: peeled, changed: false });
  }
  return out;
}
