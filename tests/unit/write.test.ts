import { describe, expect, test } from "vitest";
import { planLog } from "../../src/parts/logs/newlog";
import { infoOf, parseLog } from "../../src/parts/logs/read";
import { RULES_TEXT } from "../../src/parts/logs/rules";
import { carried, openTurn, slots, writePrompt } from "../../src/parts/logs/write";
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

describe("a log that lost something", () => {
  const five = log(
    [
      ["a", "b"],
      ["c", "d"],
    ],
    5,
  );
  const slot = (n: number) => `## Prompt ${n}:\n\n### Answer ${n}:\n\n`;

  test("a slot without its first heading is given it again, and written into", () => {
    const lost = five.replace(`## Prompt ${3}:\n\n`, "");
    expect(openTurn(turns(lost))).toBe(3);
    expect(writePrompt(lost, 3, "Go on.")).toBe(writePrompt(five, 3, "Go on."));
    // nothing written yet, or all of it taken out again: nothing is changed
    expect(writePrompt(lost, 3, "")).toBe(lost);
  });

  test("a slot gone whole: the next there is", () => {
    const lost = five.replace(slot(3), "");
    expect(openTurn(turns(lost))).toBe(4);
    expect(turns(writePrompt(lost, 4, "Go on.")).map((t) => [t.n, t.prompt])).toEqual([
      [1, "a"],
      [2, "c"],
      [4, "Go on."],
      [5, ""],
    ]);
  });

  test("a program's progress in an answer: every heading stays where it is", () => {
    const progress = five.replace("\nd\n", "\n10%\r50%\r100%\n");
    const after = writePrompt(progress, 3, "Go on.") ?? "";
    expect(after).toBe(progress.replace(slot(3), slot(3).replace(":\n\n#", ":\nGo on.\n\n#")));
  });
});

describe("a prompt not saved, and the log written by an AI meanwhile", () => {
  const saved = log([["a", "b"]], 3);
  const typed = writePrompt(saved, 2, "Mine,\nunsaved.") ?? "";
  const now = (said: [string, string][], count = 3) => log(said, count);

  test("laid into the log as it is now: the AI's words and the person's, both", () => {
    const more = now([["a", "b\n\nand the rest of it"]]).replace(
      "session: Book.1",
      "session: Book.1\ntitle: Beans",
    );
    const both = carried(saved, typed, more);
    expect(both).toBe(writePrompt(more, 2, "Mine,\nunsaved."));
    expect(turns(both)[0]?.answer).toBe("b\n\nand the rest of it");
    expect(turns(both)[1]?.prompt).toBe("Mine,\nunsaved.");
    expect(both).toContain("title: Beans");
  });

  test("also where the log was full, and the AI added its slots", () => {
    const full = log([["a", "b"]], 1);
    const mine = writePrompt(full, 2, "Mine.") ?? "";
    const both = carried(full, mine, now([["a", "b, and more"]], 11));
    expect(turns(both)).toHaveLength(11);
    expect(turns(both).slice(0, 2)).toMatchObject([{ answer: "b, and more" }, { prompt: "Mine." }]);
  });

  test("a prompt still waiting, changed: only while it waits", () => {
    const asked = now([
      ["a", "b"],
      ["c", ""],
    ]);
    const other = writePrompt(asked, 2, "c, and d") ?? "";
    expect(carried(asked, other, asked.replace("\nb\n", "\nb!\n"))).toBe(
      other.replace("\nb\n", "\nb!\n"),
    );
    const answered = now([
      ["a", "b"],
      ["c", "answered"],
    ]);
    expect(carried(asked, other, answered)).toBeNull();
  });

  test("the person chooses: its slot was written into, more was changed, or the log is broken", () => {
    const taken = now([
      ["a", "b"],
      ["The AI's.", ""],
    ]);
    expect(carried(saved, typed, taken)).toBeNull();
    expect(carried(saved, typed.replace("\nb\n", "\nmy own b\n"), now([["a", "c"]]))).toBeNull();
    expect(carried(saved, typed, now([["a", "```\nleft open"]]))).toBeNull();
  });

  test("a file from Windows stays one", () => {
    const [w, t, n] = [saved, typed, now([["a", "b2"]])].map((x) => x.replace(/\n/g, "\r\n"));
    const both = carried(w ?? "", t ?? "", n ?? "") ?? "";
    expect(both.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(turns(both).slice(0, 2)).toMatchObject([
      { answer: "b2" },
      { prompt: "Mine,\nunsaved." },
    ]);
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
