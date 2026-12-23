import { describe, expect, test } from "vitest";
import { planLog } from "../../src/parts/logs/newlog";
import { infoOf, parseLog } from "../../src/parts/logs/read";
import { RULES_TEXT } from "../../src/parts/logs/rules";
import { openTurn, slots, writePrompt } from "../../src/parts/logs/write";
import { linksIn } from "../../src/shared/links";

// A PROMPT WRITTEN INTO ITS SLOT: the right slot, exactly as written, every other letter of the
// log as it was; ten more slots when the last is written into; nothing taken that would break it.

/** A log with these turns written, and `count` slots. */
function log(said: [string, string][], count: number): string {
  const lines = ["---", "session: Book.1", "---", ""];
  for (let n = 1; n <= count; n++) {
    const [p, a] = said[n - 1] ?? ["", ""];
    lines.push(
      `## Prompt ${n}:`,
      ...(p ? [p, ""] : [""]),
      `### Answer ${n}:`,
      ...(a ? [a, ""] : [""]),
    );
  }
  return lines.join("\n");
}
const turns = (text: string | null) => parseLog(text ?? "").turns;

describe("where the next prompt goes", () => {
  test("the slot after the last answer; the last prompt's own while its answer is to come", () => {
    expect(openTurn(turns(log([], 3)))).toBe(1);
    expect(openTurn(turns(log([["a", "b"]], 3)))).toBe(2);
    expect(
      openTurn(
        turns(
          log(
            [
              ["a", "b"],
              ["c", ""],
            ],
            3,
          ),
        ),
      ),
    ).toBe(2);
  });

  test("never back into a slot left empty before the last one written", () => {
    expect(
      openTurn(
        turns(
          log(
            [
              ["a", "b"],
              ["", ""],
              ["c", "d"],
            ],
            5,
          ),
        ),
      ),
    ).toBe(4);
  });
});

describe("a prompt, written", () => {
  const before = log([["First.", "Answered."]], 4);

  test("into its slot, exactly; the rest of the file letter for letter", () => {
    const said = "Second, with a list:\n\n- one\n- two  \n\n```js\nconst a = 1;\n```";
    const after = writePrompt(before, 2, said);
    expect(turns(after)[1]?.prompt).toBe(said);
    expect(after).toBe(
      log(
        [
          ["First.", "Answered."],
          [said, ""],
        ],
        4,
      ),
    );
  });

  test("changed again before its answer, and taken out: the log is as it was", () => {
    const once = writePrompt(before, 2, "Once.") ?? "";
    expect(writePrompt(once, 2, "Twice.")).toBe(
      log(
        [
          ["First.", "Answered."],
          ["Twice.", ""],
        ],
        4,
      ),
    );
    expect(writePrompt(once, 2, "")).toBe(before);
  });

  test("blank lines around it are left out, not those inside", () => {
    expect(turns(writePrompt(before, 2, "\n\nOne.\n\nTwo.\n\n"))[1]?.prompt).toBe("One.\n\nTwo.");
  });

  test("the last slot written into: ten more, empty", () => {
    const after = writePrompt(
      log(
        [
          ["a", "b"],
          ["c", "d"],
        ],
        3,
      ),
      3,
      "The last.",
    );
    expect(turns(after).map((t) => t.n)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(after).toBe(
      log(
        [
          ["a", "b"],
          ["c", "d"],
          ["The last.", ""],
        ],
        13,
      ),
    );
  });

  test("no slot left: ten more, this one the first of them", () => {
    const after = writePrompt(log([["a", "b"]], 1), 2, "On.");
    expect(turns(after)).toHaveLength(11);
    expect(turns(after)[1]).toMatchObject({ n: 2, prompt: "On.", answer: "" });
  });

  test("a file from Windows keeps its line ends", () => {
    const after = writePrompt(before.replace(/\n/g, "\r\n"), 2, "Second.\nLine.") ?? "";
    expect(after.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(after.replace(/\r\n/g, "\n")).toBe(
      log(
        [
          ["First.", "Answered."],
          ["Second.\nLine.", ""],
        ],
        4,
      ),
    );
  });

  test("what would break the log is not taken: an open code fence, a heading of its own", () => {
    expect(writePrompt(before, 2, "```\nnever closed")).toBeNull();
    expect(writePrompt(before, 2, `Look:\n## Prompt ${7}:\nno`)).toBeNull();
    expect(writePrompt(before, 2, `\`\`\`\n## Prompt ${7}:\n\`\`\``)).not.toBeNull();
  });
});

describe("one shape for all", () => {
  test("a new log's slots are the slots a log grows by", () => {
    const { text } = planLog({
      series: "brains/Sessions/Book",
      logs: [],
      prompt: "Begin.",
      model: "An AI",
      day: new Date(2027, 0, 3),
    });
    expect(text.endsWith(slots(2, 40).join("\n"))).toBe(true);
  });

  test("the rules show a log as MY.UX reads one", () => {
    const shown = /```markdown\n([\s\S]*?)\n```/.exec(RULES_TEXT)?.[1] ?? "";
    expect(turns(shown).map((t) => [t.n, t.prompt !== "", t.answer !== ""])).toEqual([
      [1, true, true],
      [2, false, false],
    ]);
  });

  test("the rules' example is named as MY.UX names logs and finds their summaries", () => {
    const [name = "", summary = ""] = [
      ...RULES_TEXT.matchAll(/^- `(Garden Notes\/.+\.md)`$/gm),
    ].map((m) => m[1] ?? "");
    const plan = planLog({
      series: "brains/Sessions/Garden Notes",
      logs: [],
      prompt: "Where the beans go",
      model: "An AI",
      day: new Date(2027, 2, 24),
    });
    expect(plan.path.replace("G.N.1 ", "G.N.3 ")).toBe(`brains/Sessions/${name}`);
    const shown = /```markdown\n([\s\S]*?)\n```/.exec(RULES_TEXT)?.[1] ?? "";
    const entry = { path: `brains/Sessions/${name}`, kind: "note" as const };
    const info = infoOf(entry, parseLog(shown), [summary.split("/").pop() ?? ""]);
    expect([info.session, info.title, info.date]).toEqual([
      "G.N.3",
      "Where the beans go",
      plan.date,
    ]);
    expect(info.finished).toBe(true);
  });

  test("the rules bring in nothing by themselves", () => {
    expect(linksIn(RULES_TEXT, true)).toEqual([]);
  });
});
