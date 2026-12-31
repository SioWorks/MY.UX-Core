import { isValidElement, type ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { markdown, markdownWords } from "../../src/kit/markdown";

// A README's words without what was made for GitHub's own page; and a text made to break the page,
// or to keep it busy, that does neither.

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

describe("a text made to break the page stands as it is written", () => {
  type Held = { children?: ReactNode };
  /** What is drawn, as words, and every element it is drawn with. */
  const drawn = (text: string) => {
    const names: string[] = [];
    let words = "";
    const waits: ReactNode[] = [markdown(text)];
    while (waits.length) {
      const one = waits.pop();
      if (typeof one === "string") words += one;
      else if (Array.isArray(one)) waits.push(...one.toReversed());
      else if (isValidElement<Held>(one)) {
        names.push(String(one.type));
        waits.push(one.props.children);
      }
    }
    return { words, names };
  };

  test("quotes and lists in one another, on one line and on many", () => {
    for (const opens of [">", "- ", "1. "]) {
      const text = `${opens.repeat(4000)}beans`;
      expect(drawn(text).words === text, opens).toBe(true);
    }
    const steps = Array.from({ length: 300 }, (_, i) => `${"  ".repeat(i)}- ${i}`).join("\n");
    expect(drawn(steps).words).toContain("- 299");
    // as deep as anybody writes, each is drawn
    expect(drawn("> - 1. > beans").names).toEqual([
      ...["div", "blockquote", "ul", "li", "ol", "li", "blockquote", "p"],
    ]);
    // a line of strokes is a line, however long
    expect(drawn(`Beans\n\n${"-".repeat(300)}\n\nPeas`).names).toContain("hr");
  });

  test("one emphasis in another, nearly two thousand times", () => {
    const { words, names } = drawn(`${"*a ".repeat(1900)}${"a*".repeat(1900)}`);
    // the first hundred are drawn, what lies deeper is written out
    expect(words.startsWith("a a a ")).toBe(true);
    expect(words.includes("*a *a a*a*")).toBe(true);
    expect(names.length).toBeLessThan(110);
  });

  test("a paragraph without an end is not looked through, those beside it are", () => {
    const long = `**Beans** ${"[a](".repeat(3000)}`;
    const { words, names } = drawn(`**Peas**\n\n${long}\n\n**Roots**`);
    expect(words === `Peas${long}Roots`).toBe(true);
    expect(names.filter((n) => n === "strong")).toHaveLength(2);
    expect(markdownWords(long) === long).toBe(true);
  });
});
