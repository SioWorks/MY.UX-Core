import { expect, test } from "vitest";
import { wordsIn } from "../../src/shared/words";

// THE COUNT OF WORDS, the same everywhere: held against what it stands for, written as a pattern.

/** What it counts, said in one line; too slow for every note of a home. */
const plainly = (text: string) =>
  (text.match(/\S+/g) ?? []).filter((piece) => /[\p{L}\p{N}]/u.test(piece)).length;

test("what holds a letter or a figure is a word, whatever stands around it", () => {
  const texts = {
    "": 0,
    " – x ": 1,
    "**Written.** It's 4.5 : 1": 4,
    "- [ ] beans\n- [x] peas": 3,
    "ä b\u00a0c": 3,
    "漢字 か ٣": 3,
    "𝒜 🙂 🙂a": 2,
    "a\u2003b\u2028c": 3,
  };
  for (const [text, n] of Object.entries(texts)) expect([text, wordsIn(text)]).toEqual([text, n]);
});

test("as the pattern counts, in any order of signs", () => {
  const signs = [..."aZ9 \n\t-—*ä漢٣", "\u00a0", "\u2003", "\ufeff", "\u0301", "𝒜", "🙂", "\ud835"];
  // the same row of numbers every time: a check that fails today fails tomorrow
  let at = 7;
  const next = () => {
    at = (at * 48271) % 2147483647;
    return signs[at % signs.length];
  };
  for (let i = 0; i < 5000; i++) {
    const text = Array.from({ length: i % 14 }, next).join("");
    expect([text, wordsIn(text)]).toEqual([text, plainly(text)]);
  }
});
