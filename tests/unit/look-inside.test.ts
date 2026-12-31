import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Text } from "../../src/parts/github/Look";
import { piecesBetween } from "../../src/shared/pieces";

// THE LINES OF A FILE, drawn: the words marked that are other in a line written anew, and that a file
// of long lines does not hold the window up.

/** As a file with these lines in place of those is told. */
const drawn = (was: string[], now: string[]) =>
  renderToStaticMarkup(
    createElement(Text, {
      file: "beds.md",
      said: {
        what: "text",
        more: 0,
        places: [
          {
            was: 1,
            now: 1,
            lines: [
              ...was.map((text) => ({ kind: "gone", text }) as const),
              ...now.map((text) => ({ kind: "new", text }) as const),
            ],
          },
        ],
      },
    }),
  );

test("in a line written anew the words are marked that are other; two that are not alike stay as they are", () => {
  const html = drawn(
    ["The wall is warm.", "Peas"],
    ["The wall is cold.", "Something else altogether"],
  );
  expect(html.match(/<mark>[^<]*<\/mark>/g)).toEqual(["<mark>warm</mark>", "<mark>cold</mark>"]);
});

test("of a file with many long lines the first are compared word by word, and the rest told as they are", () => {
  // a table of numbers, each of its lines as long as one is told
  const row = (seed: number) =>
    Array.from({ length: 1000 }, (_, i) => (i % 2 ? i % 7 : (i * seed) % 10)).join(",");
  const [was, now] = [
    Array.from({ length: 8 }, () => row(3)),
    Array.from({ length: 8 }, () => row(7)),
  ];
  const lines = drawn(was, now).split("<li").slice(1);
  expect(lines).toHaveLength(16);
  const marked = lines.map((l) => l.includes("<mark>"));
  expect(marked[0]).toBe(true);
  expect(marked[7]).toBe(false);
  expect(marked[8]).toBe(true);
  expect(marked[15]).toBe(false);
});

test("where there is no room left, what lies between two texts' common ends is one piece", () => {
  const room = { left: 20 };
  const [was, now] = ["a b c d e", "a x c y e"];
  const first = piecesBetween(was, now, room);
  expect(first.filter((p) => p.changed).map((p) => [p.was, p.is])).toEqual([["b c d", "x c y"]]);
  expect(room.left).toBe(20);
  const enough = { left: 25 };
  expect(piecesBetween(was, now, enough).filter((p) => p.changed)).toHaveLength(2);
  expect(enough.left).toBe(0);
});
