import { describe, expect, test } from "vitest";
import { AGENTS } from "../../src/main/notes/foundation";
import { BESIDE_GITHUB, GITHUB_LINE, tellsOfGitHub } from "../../src/shared/github";
import { withItem, withLine, withoutImport } from "../../src/shared/lines";

// ONE LINE IN AGENTS.md, as a module puts it there: before the first section, once, and taken
// out again without a trace.

const LINE = "Every session starts here: @brains/Sessions/RULES.md";
const FILE = "# AGENTS.md\n\nThe rules.\n\n## This folder\n\nA home.\n";
const withoutLine = (text: string) => withoutImport(text, "AGENTS.md", "brains/Sessions/RULES.md");

describe("a line put into a file", () => {
  test("a paragraph of its own before the first section; there once", () => {
    const after = withLine(FILE, LINE);
    expect(after).toBe(`# AGENTS.md\n\nThe rules.\n\n${LINE}\n\n## This folder\n\nA home.\n`);
    expect(withLine(after, LINE)).toBe(after);
  });
  test("a heading inside a code block is no section: the line never goes into one", () => {
    const coded = "# A\n\n```\n## Not one\n```\n\nWords.\n\n## One\n\nMore.\n";
    expect(withLine(coded, LINE)).toBe(coded.replace("## One", `${LINE}\n\n## One`));
  });
  test("standing in a code block only, it is not there yet; a block never closed has it before it", () => {
    const shown = `# A\n\n\`\`\`\n${LINE}\n\`\`\`\n`;
    expect(withLine(shown, LINE)).toBe(`${shown}\n${LINE}\n`);
    const open = "# A\n\n```\nnever closed\n";
    expect(withLine(open, LINE)).toBe(`# A\n\n${LINE}\n\n\`\`\`\nnever closed\n`);
  });
  test("at the end of a file without sections; alone in an empty one", () => {
    expect(withLine("@AGENTS.md\n", LINE)).toBe(`@AGENTS.md\n\n${LINE}\n`);
    expect(withLine("", LINE)).toBe(`${LINE}\n`);
  });
});

describe("the line taken out", () => {
  test("the file is as it was, with Windows' line ends too", () => {
    expect(withoutLine(withLine(FILE, LINE))).toBe(FILE);
    const windows = FILE.replace(/\n/g, "\r\n");
    expect(withoutLine(withLine(windows, LINE))).toBe(windows);
  });
  test("every other line keeps its own ending, in a file that has both", () => {
    const mixed = `# T\r\n\nOne.\r\n\n${LINE}\n\n## Two\r\nThree.\n`;
    expect(withoutLine(mixed)).toBe("# T\r\n\nOne.\r\n\n## Two\r\nThree.\n");
  });
  test("a heading that had nothing but the line goes with it; one that has more, and the title, stay", () => {
    const under = `# T\n\nWords.\n\n## Each session\n\n${LINE}\n\n## This folder\n\nA home.\n`;
    expect(withoutLine(under)).toBe("# T\n\nWords.\n\n## This folder\n\nA home.\n");
    expect(withoutLine(`## One\n\n${LINE}\n`)).toBe("");
    const more = `## Each session\n\n${LINE}\n\n### And\n\nmore\n`;
    expect(withoutLine(more)).toBe("## Each session\n\n### And\n\nmore\n");
    expect(withoutLine(`# T\n\n${LINE}\n\n## Next\n`)).toBe("# T\n\n## Next\n");
  });
  test("in other words by now, it is found by the rules it brings in", () => {
    const reworded = withLine(FILE, "Read this first: @brains/Sessions/RULES.md");
    expect(withoutLine(reworded)).toBe(FILE);
  });
  test("where it stands no more, nothing is touched", () => {
    expect(withoutLine(FILE)).toBe(FILE);
  });
});

describe("a file asked for no more", () => {
  const without = (text: string) => withoutImport(text, "AGENTS.md", "brains/Gone/our rules.md");
  const GONE = "@brains/Gone/our\\ rules.md";

  test("a line that brings in nothing else goes whole, wherever it stands", () => {
    expect(without(`# A\n\nFirst the rules: ${GONE}\n\nThen work.\n`)).toBe("# A\n\nThen work.\n");
    expect(without(`- one\n- ${GONE}\n- three\n`)).toBe("- one\n- three\n");
    expect(without(`${GONE}\n@AGENTS2.md\n${GONE}\n`)).toBe("@AGENTS2.md\n");
  });

  test("a line that leads elsewhere too keeps the rest", () => {
    expect(without(`Rules: @a.md, ${GONE} and @b.md.`)).toBe("Rules: @a.md and @b.md.");
    expect(without(`Rules: ${GONE} and @b.md.`)).toBe("Rules: @b.md.");
    expect(without(`Rules: @a.md ${GONE}\n`)).toBe("Rules: @a.md \n");
    expect(without(`${GONE}, see [the plan](brains/Work/plan.md)`)).toBe(
      "see [the plan](brains/Work/plan.md)",
    );
  });

  test("another file, and one only named in code, are left alone", () => {
    const text = `@brains/Gone/other.md\n\n\`${GONE}\`\n`;
    expect(without(text)).toBe(text);
  });
});

describe("a line of a list put under another", () => {
  const put = (text: string) => withItem(text, "- `c/` — third", "`b/`");
  test("right under the one it is named beside, and what that one goes on with", () => {
    expect(put("- `a/` — first\n- `b/` — second\n- `z` — last\n")).toBe(
      "- `a/` — first\n- `b/` — second\n- `c/` — third\n- `z` — last\n",
    );
    expect(put("* `b/` — second,\n  told on\n  * and in it\n\nWords.\n")).toBe(
      "* `b/` — second,\n  told on\n  * and in it\n* `c/` — third\n\nWords.\n",
    );
  });
  test("in the file's own line ends, and under a last line that has none", () => {
    expect(put("- `b/` — second\r\n- `z`\r\n")).toBe(
      "- `b/` — second\r\n- `c/` — third\r\n- `z`\r\n",
    );
    expect(put("- `b/` — second")).toBe("- `b/` — second\n- `c/` — third");
    expect(put("- `a/`\r\n- `b/` — second")).toBe("- `a/`\r\n- `b/` — second\r\n- `c/` — third");
  });
  test("where no list names that one, as any line; a list shown in a code block is none", () => {
    expect(put(FILE)).toBe(withLine(FILE, "- `c/` — third"));
    const shown = "# A\n\n```\n- `b/` — second\n```\n";
    expect(put(shown)).toBe(withLine(shown, "- `c/` — third"));
  });
  test("the repositories' line stands under `parts/` in the foundation MY.UX makes, and is known there in any words", () => {
    const after = withItem(AGENTS, GITHUB_LINE, BESIDE_GITHUB);
    const lines = after.split("\n");
    expect(lines[lines.indexOf(GITHUB_LINE) - 1]).toMatch(/^- `parts\/` — /);
    expect(lines[lines.indexOf(GITHUB_LINE) + 1]).toMatch(/^- `my\.ux\.json` — /);
    expect(tellsOfGitHub(AGENTS)).toBe(false);
    expect(tellsOfGitHub(after)).toBe(true);
    expect(tellsOfGitHub("Leave `github/` alone.")).toBe(true);
    expect(tellsOfGitHub("My GitHub, and `my-github/`.")).toBe(false);
  });
});
