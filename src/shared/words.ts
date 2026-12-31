// HOW MANY WORDS a text holds, counted the same everywhere.

const LETTER = /[\p{L}\p{N}]/u;
const BLANK = /\s/;

/** Letters and figures of the plain kind, as nearly all are. */
const isPlain = (c: number) =>
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57);

/**
 * The words in a text: what stands between two blanks and holds a letter or a figure — a list's dash
 * and a heading's marks are none. Gone through once, letter by letter: at the start every note of the
 * home is counted, and a pattern takes four times as long, or stands still at a long line of dashes.
 */
export function wordsIn(text: string): number {
  let n = 0;
  /** Between two blanks, and whether a letter was met there already. */
  let within: "nothing" | "marks" | "a word" = "nothing";
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    let isLetter: boolean;
    if (c < 128) {
      if (c === 32 || (c >= 9 && c <= 13)) {
        within = "nothing";
        continue;
      }
      isLetter = isPlain(c);
    } else {
      const sign = String.fromCodePoint(text.codePointAt(i) ?? c);
      // a letter outside the first plane takes two places
      i += sign.length - 1;
      if (BLANK.test(sign)) {
        within = "nothing";
        continue;
      }
      isLetter = within !== "a word" && LETTER.test(sign);
    }
    if (within === "a word") continue;
    within = isLetter ? "a word" : "marks";
    if (isLetter) n++;
  }
  return n;
}
