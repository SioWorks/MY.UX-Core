import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { decorate, linkContext, noteLanguage } from "../../src/parts/desk/editor/live";

// THE LIVE VIEW'S MARKS, worked out without a window. The editor stops for good where a hidden
// stretch reaches over the end of a line, or a mark stands over nothing: whatever is written, neither
// may come out of here.

/** What is hidden of a text, and the text as it then reads; `cursor`, where one writes, if one does. */
function drawn(doc: string, cursor?: number) {
  const state = EditorState.create({
    doc,
    selection: { anchor: cursor ?? 0 },
    extensions: [noteLanguage, linkContext.of({ path: "brains/A/a.md", notes: [] })],
  });
  ensureSyntaxTree(state, doc.length, 5000);
  const hidden: string[] = [];
  let reads = "";
  let at = 0;
  decorate({
    state,
    hasFocus: cursor !== undefined,
    visibleRanges: [{ from: 0, to: doc.length }],
  }).between(0, doc.length, (from, to, value) => {
    // a mark over words has a class; what takes the place of words has none, or a sign of its own
    if (value.spec.class || to <= from) return;
    hidden.push(doc.slice(from, to));
    reads += doc.slice(at, from);
    at = to;
  });
  return { hidden, reads: reads + doc.slice(at) };
}

describe("a picture's tag over several lines", () => {
  const TAG = '<img\n  src="a.png"\n  alt="The Desk"\n/>';
  test.each([
    ["on its own", `${TAG}\n`],
    ["in a paragraph", `A picture:\n${TAG}\nand on.\n`],
    ["over two lines", '# Name\n\n<img src="a.png"\n     width="600" alt="The Desk">\n'],
    ["with its title below", '![The Desk](a.png\n"A title")\n'],
  ])("%s: each line hidden by itself, its words left", (_, doc) => {
    const { hidden, reads } = drawn(doc);
    expect(hidden.length).toBeGreaterThan(1);
    expect(hidden.filter((h) => h.includes("\n"))).toEqual([]);
    expect(reads).toContain("The Desk");
    expect(reads).not.toContain("a.png");
  });

  test("the line one writes in it shows all that stands there", () => {
    const { reads } = drawn(`${TAG}\n`, TAG.indexOf("src"));
    expect(reads).toContain('  src="a.png"');
    expect(reads).not.toContain("<img");
  });
});

test("a name in brackets with no words after its bar shows the name", () => {
  expect(drawn("To [[colours|]] now").reads).toBe("To colours now");
  expect(drawn("To [[colours|the wall]] now").reads).toBe("To the wall now");
  expect(drawn("To [[colours]] now").reads).toBe("To colours now");
});

test("words struck through read without their marks", () => {
  expect(drawn("It is ~~cold~~ **warm**.").reads).toBe("It is cold warm.");
});
