import { expect, test } from "vitest";
import { markdownWords } from "../../src/kit/markdown";

// A README's words without what was made for GitHub's own page.

test("its HTML and its pictures are left out, the words between the tags stay", () => {
  const readme = [
    '<p align="center"><img src="logo.svg"></p>',
    "",
    "[![build](https://example.com/b.svg)](https://example.com) ![alone](a.png)",
    "",
    "# Beans",
    "",
    "Words, <b>strong</b> ones.<br>",
    "",
    "<div>",
    "Told in a block.",
    "<!-- not said -->",
    "<script>run()</script>",
    "</div>",
    "",
    "[A link](https://example.com) stays.",
  ].join("\n");
  const words = markdownWords(readme);
  expect(words.split("\n").filter(Boolean)).toEqual([
    "# Beans",
    "Words, strong ones.",
    "Told in a block.",
    "[A link](https://example.com) stays.",
  ]);
});

test("in code nothing is taken for HTML", () => {
  const text = "Write `<b>` so:\n\n```html\n<b>bold</b>\n![x](y)\n```\n";
  expect(markdownWords(text)).toBe(text);
});
