import { EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { replacing } from "../../src/parts/desk/editor/replaced";

// A TEXT FROM OUTSIDE LAID OVER THE ONE THAT IS SHOWN: it comes out letter for letter, and the
// cursor stays in the words it stood in. `|` is the cursor.

/** The text and the cursor after another program wrote. */
function laid(shown: string, now: string): string {
  const at = shown.indexOf("|");
  const state = EditorState.create({ doc: shown.replace("|", ""), selection: { anchor: at } });
  const next = state.update({ changes: replacing(state.doc.toString(), now) }).state;
  expect(next.doc.toString()).toBe(now);
  const { head } = next.selection.main;
  return `${now.slice(0, head)}|${now.slice(head)}`;
}

describe("the cursor stays in its words", () => {
  test("written on above it, in the middle of a line", () => {
    expect(
      laid("# Plan\n\nFirst.\n\nI was here|\n", "# Plan\n\nFirst, and more.\n\nI was here\n"),
    ).toBe("# Plan\n\nFirst, and more.\n\nI was here|\n");
  });
  test("a paragraph put before it, and one after", () => {
    expect(
      laid("One.\n\nI was| here.\n\nLast.", "New.\n\nOne.\n\nI was here.\n\nNew too.\n\nLast."),
    ).toBe("New.\n\nOne.\n\nI was| here.\n\nNew too.\n\nLast.");
  });
  test("at the start of a line a paragraph is put before, and at the text's end", () => {
    expect(laid("One.\n|Two.", "One.\nNew.\nTwo.")).toBe("One.\nNew.\n|Two.");
    expect(laid("One.|", "One.\nNew.")).toBe("One.|\nNew.");
    expect(laid("|One.", "New.\nOne.")).toBe("|New.\nOne.");
  });
  test("its own line changed before it and after it", () => {
    expect(laid("the wall is warm|", "The wall is warm")).toBe("The wall is warm|");
    expect(laid("The| wall is warm", "The wall is warmer")).toBe("The| wall is warmer");
  });
  test("what it stood in deleted: where that was", () => {
    expect(laid("One.\nTwo| of them.\nThree.", "One.\nThree.")).toBe("One.|\nThree.");
  });
});

describe("letter for letter", () => {
  test.each([
    ["the same lines, once more", "a\na\n", "a\na\na\n"],
    ["the same lines, one less", "a\na\na\n", "a\na\n"],
    ["equal at both ends", "abcabc", "abcXabc"],
    ["equal ends that overlap", "aXa", "aa"],
    ["emptied", "One.\n\nTwo.\n", ""],
    ["emptied to its line ends", "One.\n\nTwo.\n", "\n\n"],
    ["begun", "", "One.\n"],
    ["all of it another", "One.\nTwo.", "Three.\nFour.\nFive."],
    ["its last line end gone", "One.\n", "One."],
    ["its last line end come", "One.", "One.\n"],
    ["its first line gone", "One.\nTwo.\n", "Two.\n"],
    ["its last line gone", "One.\nTwo.", "One."],
    ["a sign of two halves", "a 😀 b", "a 😁 b"],
  ])("%s", (_, shown, now) => {
    laid(`|${shown}`, now);
    laid(`${shown}|`, now);
  });

  test("any text into any other, of a few lines that come again and again", () => {
    // the same numbers at every run
    let seed = 7;
    const next = (below: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    const lines = ["", "", "a", "b", "ab", "aba", "- a"];
    const text = () => Array.from({ length: next(9) }, () => lines[next(lines.length)]).join("\n");
    for (let i = 0; i < 3000; i++) laid(`|${text()}`, text());
  });
});
