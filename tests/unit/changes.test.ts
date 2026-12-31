import { describe, expect, test } from "vitest";
import { marksOf, movedTo, putBack } from "../../src/kit/changes";
import { piecesBetween } from "../../src/shared/pieces";
import { worked } from "./worked";

// WHAT A CORRECTION CHANGED: the pieces give back both texts; every change can be pointed at; the
// marks keep step with what is written on; and Put mine back brings the person's own words back.

const changes = (a: string, b: string) =>
  piecesBetween(a, b)
    .filter((p) => p.changed)
    .map((p) => [p.was, p.is]);

const PAIRS: [string, string][] = [
  ["i think a cheap model is more then enough", "I think a cheap model is more than enough"],
  ["on the right side next to it", "On the right side, next to it"],
  ["we cann add the the key", "We can add the key"],
  ["the the", "the"],
  ["ganz ganz schön, oder ?", "Ganz schön, oder?"],
  ["One.\n\ntwo", "One.\n\nTwo"],
  ["", "Something"],
  ["Something", ""],
  ["same", "same"],
  ["a b c d e", "v w x y z"],
];

test("the pieces, joined, are both texts", () => {
  for (const [a, b] of PAIRS) {
    const pieces = piecesBetween(a, b);
    expect(pieces.map((p) => p.was).join("")).toBe(a);
    expect(pieces.map((p) => p.is).join("")).toBe(b);
  }
});

test("each place that changed is one change", () => {
  expect(changes("i think it is more then enough", "I think it is more than enough")).toEqual([
    ["i", "I"],
    ["then", "than"],
  ]);
  expect(changes("the side next to it", "the side, next to it")).toEqual([["", ","]]);
  expect(changes("same", "same")).toEqual([]);
});

test("a word taken out is pointed at by the one before it, or after it", () => {
  expect(changes("add the the key", "add the key")).toEqual([["the the", "the"]]);
  expect(changes("So so it is", "it is")).toEqual([["So so it", "it"]]);
  for (const [a, b] of PAIRS.filter(([, to]) => to))
    for (const [, is] of changes(a, b)) expect(is?.trim()).not.toBe("");
});

test("a very long text is compared in a moment", () => {
  const words = Array.from({ length: 3000 }, (_, i) => `word${i % 97}`);
  const wrong = words.map((w, i) => (i % 9 ? w : `${w}x`)).join(" ");
  const took = worked();
  const pieces = piecesBetween(wrong, words.join(" "));
  expect(took()).toBeLessThan(3000);
  expect(pieces.filter((p) => p.changed)).toHaveLength(334);
  expect(pieces.map((p) => p.is).join("")).toBe(words.join(" "));
});

describe("the marks", () => {
  const was = "i think the gramar is more then fine";
  const is = "I think the grammar is more than fine";
  const marked = marksOf(piecesBetween(was, is));
  const words = (c: ReturnType<typeof movedTo>) => c?.marks.map((m) => c.text.slice(m.from, m.to));

  test("stand at the corrected words", () => {
    expect(marked.text).toBe(is);
    expect(words(marked)).toEqual(["I", "grammar", "than"]);
  });
  test("go along with what is written before them, and stay before what is written after", () => {
    const now = movedTo(marked, is.replace("grammar is", "grammar really is"));
    expect(words(now)).toEqual(["I", "grammar", "than"]);
  });
  test("go where the person writes into one, and none are left when all is rewritten", () => {
    expect(words(movedTo(marked, is.replace("grammar", "gram")))).toEqual(["I", "than"]);
    expect(movedTo(marked, "Something else entirely.")).toBeNull();
    expect(movedTo(marked, "")).toBeNull();
  });
  test("bring the person's words back, and leave what they wrote since", () => {
    expect(putBack(marked)).toBe(was);
    const on = movedTo(marked, `${is}, and one more thing`);
    expect(on && putBack(on)).toBe(`${was}, and one more thing`);
    for (const [a, b] of PAIRS) expect(putBack(marksOf(piecesBetween(a, b)))).toBe(a);
  });
});
