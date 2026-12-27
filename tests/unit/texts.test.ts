import { describe, expect, test } from "vitest";
import { markedAgain, marksOf, putBack } from "../../src/kit/changes";
import { paragraphAt } from "../../src/kit/texts";
import { piecesBetween } from "../../src/shared/pieces";

// A right-click on a text: which paragraph is meant, and what stands corrected when a part is
// corrected after another.

describe("the paragraph under the pointer", () => {
  const text = "# Beds\n\n  The wall is warm.  \n- Water\nLast";
  const meant = (at: number) => text.slice(...paragraphAt(text, at));

  test("is the line, without the space at its ends", () => {
    expect(meant(3)).toBe("# Beds");
    expect(meant(text.indexOf("warm"))).toBe("The wall is warm.");
    expect(meant(text.indexOf("Water"))).toBe("- Water");
    expect(meant(text.length)).toBe("Last");
    expect(meant(0)).toBe("# Beds");
  });

  test("is nothing on an empty line, and in an empty text", () => {
    expect(meant(7)).toBe("");
    expect(paragraphAt("", 0)).toEqual([0, 0]);
    expect(paragraphAt("   ", 1)[0]).toBe(paragraphAt("   ", 1)[1]);
  });
});

describe("corrected part by part", () => {
  const stands = (t: string) => ({ was: t, is: t, changed: false });
  const was = "one tow three\nfuor five";

  test("a second part moves the places of the first along, and all go back together", () => {
    const at = was.indexOf("\n");
    // the lower line first, then the one above it, which grows
    const lower = markedAgain(null, [
      stands(was.slice(0, at + 1)),
      ...piecesBetween("fuor five", "four five"),
    ]);
    expect(lower.text).toBe("one tow three\nfour five");
    const both = markedAgain(lower, [
      ...piecesBetween("one tow three", "one and two three"),
      stands("\nfour five"),
    ]);
    expect(both.text).toBe("one and two three\nfour five");
    const words = both.marks.map((m) => both.text.slice(m.from, m.to));
    expect(words.at(-1)).toBe("four");
    expect(both.marks.at(-1)?.was).toBe("fuor");
    expect(putBack(both)).toBe(was);
  });

  test("a place corrected once more is one place", () => {
    const first = marksOf(piecesBetween("a tow b", "a two b"));
    const again = markedAgain(first, piecesBetween("a two b", "a too b"));
    expect(again.marks).toHaveLength(1);
    expect(again.text).toBe("a too b");
  });
});
