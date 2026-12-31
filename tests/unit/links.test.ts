import { describe, expect, it } from "vitest";
import {
  importPath,
  linksIn,
  linkTo,
  mendLinks,
  nameOf,
  normalise,
  relativeLink,
  resolve,
} from "../../src/shared/links";

const NOTES = [
  "brains/Work/plan.md",
  "brains/Work/today.md",
  "brains/Work/Ideas/colours.md",
  "brains/Work/Ideas/names old.md",
  "brains/Ideas/colours.md",
  "brains/Logs/Session 3.md",
];

describe("reading links", () => {
  it("reads paths and names, with their lines, in order", () => {
    const text = "# Plan\nsee [the colours](Ideas/colours.md)\nand [[today]] too\n";
    expect(
      linksIn(text).map(({ kind, target, text: t, line }) => ({ kind, target, t, line })),
    ).toEqual([
      { kind: "path", target: "Ideas/colours.md", t: "the colours", line: 2 },
      { kind: "name", target: "today", t: "today", line: 3 },
    ]);
  });

  it("leaves out the web, anchors, pictures and code", () => {
    const text = [
      "[site](https://sio.works) [mail](mailto:a@b.c) [top](#top) ![pic](pic.png)",
      "`[not](a.md)` and",
      "```",
      "[[not either]]",
      "```",
      "[yes](plan.md)",
    ].join("\n");
    expect(linksIn(text).map((l) => l.target)).toEqual(["plan.md"]);
  });

  it("reads a name's shown text, and a path in angle brackets", () => {
    expect(linksIn("[[colours|the colours]]")[0]).toMatchObject({
      target: "colours",
      text: "the colours",
    });
    expect(linksIn("[x](<names old.md>)")[0]?.target).toBe("names old.md");
  });
});

describe("where a link leads", () => {
  const from = "brains/Work/plan.md";
  const one = (text: string) => {
    const link = linksIn(text)[0];
    if (!link) throw new Error("no link");
    return resolve(from, link, NOTES);
  };

  it("follows a path from the note's own folder, encoded or not, with or without .md", () => {
    expect(one("[c](Ideas/colours.md)")).toBe("brains/Work/Ideas/colours.md");
    expect(one("[n](Ideas/names%20old.md)")).toBe("brains/Work/Ideas/names old.md");
    expect(one("[t](today)")).toBe("brains/Work/today.md");
    expect(one("[s](../Logs/Session%203.md)")).toBe("brains/Logs/Session 3.md");
  });

  it("finds a name, nearest first", () => {
    expect(one("[[today]]")).toBe("brains/Work/today.md");
    expect(one("[[colours]]")).toBe("brains/Work/Ideas/colours.md");
    expect(one("[[Session 3]]")).toBe("brains/Logs/Session 3.md");
  });

  it("says when a link leads nowhere", () => {
    expect(one("[x](nowhere.md)")).toBeNull();
    expect(one("[[nowhere]]")).toBeNull();
    expect(one("[x](../../../out.md)")).toBeNull();
  });
});

describe("writing a link", () => {
  it("writes the path relative to the note, each name encoded", () => {
    expect(relativeLink("brains/Work/plan.md", "brains/Work/Ideas/colours.md")).toBe(
      "Ideas/colours.md",
    );
    expect(relativeLink("brains/Work/Ideas/colours.md", "brains/Work/plan.md")).toBe("../plan.md");
    expect(relativeLink("brains/Work/plan.md", "brains/Logs/Session 3.md")).toBe(
      "../Logs/Session%203.md",
    );
  });

  it("works paths out, and names a note", () => {
    expect(normalise("brains/Work/./Ideas/../plan.md")).toBe("brains/Work/plan.md");
    expect(normalise("../x")).toBeNull();
    expect(nameOf("brains/Work/Ideas/colours.md")).toBe("colours");
  });
});

describe("names with brackets, a bar or a hash", () => {
  const from = "brains/Work/plan.md";
  it("the link written to one is read as leading there", () => {
    for (const note of [
      "brains/Work/Notes (old).md",
      "brains/Work/Notes [1].md",
      "brains/Work/a) b (c.md",
      "brains/Work/C# | notes.md",
    ]) {
      const [link, ...more] = linksIn(`See ${linkTo(from, note)} too.`);
      expect(more).toEqual([]);
      expect(link && resolve(from, link, [note])).toBe(note);
    }
    expect(linkTo(from, "brains/Work/Notes (old) [1].md")).toBe(
      "[Notes (old) 1](Notes%20%28old%29%20%5B1%5D.md)",
    );
  });

  it("a path written by hand is read whole, in angle brackets or with its brackets in pairs", () => {
    const said = (text: string) => linksIn(text).map((l) => [l.target, l.to]);
    for (const [text, target] of [
      ["[x](<Notes (G.N).md>)", "Notes (G.N).md"],
      ['[x](<Notes (old).md> "its title")', "Notes (old).md"],
      ["[x](Notes_(old).md)", "Notes_(old).md"],
      ["[x](Notes_(old.md)", "Notes_(old.md"],
      ["[x](<../a) b (c.md>)", "../a) b (c.md"],
    ] as const)
      expect(said(`${text} (and more) [y](b.md).`)).toEqual([
        [target, text.length],
        ["b.md", `${text} (and more) [y](b.md)`.length],
      ]);
    const two = "[x](<a (1).md>) [y](<b (2).md>)";
    const moved = (n: string) => n.replace("/a (1)", "/c (3)");
    const before = ["brains/Work/a (1).md", "brains/Work/b (2).md", from];
    expect(mendLinks(two, from, from, before, before.map(moved), moved).text).toBe(
      "[x](c%20%283%29.md) [y](<b (2).md>)",
    );
  });

  it("a name link to a note renamed to one becomes a path, its place and its words kept", () => {
    const now = "brains/Work/Today #2.md";
    const moved = (n: string) => (n === "brains/Work/today.md" ? now : n);
    const after = NOTES.map(moved);
    const { text } = mendLinks("[[today]] [[today#Noon|midday]]", from, from, NOTES, after, moved);
    expect(text).toBe("[Today #2](Today%20%232.md) [midday](Today%20%232.md#Noon)");
  });
});

describe("mending links after a move", () => {
  const before = ["brains/W/a.md", "brains/W/b.md", "brains/W/F/c.md"];
  const moved = (p: string) => (p === "brains/W/F/c.md" ? "brains/W/G/c.md" : p);
  const after = before.map(moved);

  it("writes anew only what no longer leads where it led", () => {
    const text = "[c](F/c.md) [b](b.md) [x](nowhere.md) [[c]] `[c](F/c.md)`";
    expect(mendLinks(text, "brains/W/a.md", "brains/W/a.md", before, after, moved)).toEqual({
      text: "[c](G/c.md) [b](b.md) [x](nowhere.md) [[c]] `[c](F/c.md)`",
      mended: 1,
    });
  });

  it("writes a name link with more of its folders when the name alone leads elsewhere", () => {
    const notes = ["brains/W/a.md", "brains/W/F/c.md", "brains/W/H/d.md"];
    const rename = (p: string) => (p === "brains/W/H/d.md" ? "brains/W/H/c.md" : p);
    const out = mendLinks(
      "[[d]]",
      "brains/W/a.md",
      "brains/W/a.md",
      notes,
      notes.map(rename),
      rename,
    );
    expect(out.text).toBe("[[H/c]]");
  });
});

describe("imports, in the foundation", () => {
  it("reads @ paths only when asked, with escaped spaces; never addresses, quotes or code", () => {
    const text = [
      "@AGENTS.md",
      "Read @brains/Rules/how\\ we\\ work.md first.",
      'mail me at someone@example.com, "@quoted", `@code`',
    ].join("\n");
    expect(linksIn(text)).toEqual([]);
    expect(linksIn(text, true).map(({ kind, target, line }) => [kind, target, line])).toEqual([
      ["import", "AGENTS.md", 1],
      ["import", "brains/Rules/how we work.md", 2],
    ]);
  });

  it("leads from the importing file's folder, never out of the home", () => {
    const notes = ["AGENTS.md", "brains/Rules/how we work.md"];
    const [first, second] = linksIn("@AGENTS.md @brains/Rules/how\\ we\\ work.md @~/x.md", true);
    if (!first || !second) throw new Error("imports not read");
    expect(resolve("CLAUDE.md", first, notes)).toBe("AGENTS.md");
    expect(resolve("CLAUDE.md", second, notes)).toBe("brains/Rules/how we work.md");
    expect(importPath("CLAUDE.md", "~/x.md")).toBeNull();
    expect(importPath("brains/W/a.md", "../../x.md")).toBe("x.md");
    expect(importPath("a.md", "../x.md")).toBeNull();
  });

  it("is written anew, spaces escaped, when what it brings in moves", () => {
    const before = ["AGENTS.md", "brains/Rules/how we work.md"];
    const moved = (p: string) =>
      p === "brains/Rules/how we work.md" ? "brains/Rules/the rules.md" : p;
    const text = "First: @brains/Rules/how\\ we\\ work.md.\n";
    expect(
      mendLinks(text, "AGENTS.md", "AGENTS.md", before, before.map(moved), moved, true),
    ).toEqual({
      text: "First: @brains/Rules/the\\ rules.md.\n",
      mended: 1,
    });
    expect(mendLinks(text, "AGENTS.md", "AGENTS.md", before, before.map(moved), moved).mended).toBe(
      0,
    );
  });
});

describe("a letter written in two ways", () => {
  // macOS's own programs name a file with the letter and its dots; everybody else types the letter whole
  const onDisk = "brains/Work/Ga\u0308rten.md";
  const notes = [onDisk, "brains/Work/plan.md"];
  const from = "brains/Work/plan.md";
  const leads = (text: string, imports = false) =>
    linksIn(text, imports).map((link) => resolve(from, link, notes));

  it("is one: the link leads to the note, as it is named on disk", () => {
    expect(leads("[G](G\u00e4rten.md) [G](G%C3%A4rten.md) [G](Ga\u0308rten)")).toEqual([
      onDisk,
      onDisk,
      onDisk,
    ]);
    expect(leads("[[g\u00e4rten]] [[Work/G\u00e4rten]]")).toEqual([onDisk, onDisk]);
    expect(leads("@G\u00e4rten.md", true)).toEqual([onDisk]);
  });

  it("where a disk holds both, each link leads to its own", () => {
    const whole = "brains/Work/G\u00e4rten.md";
    const both = [onDisk, whole];
    const [link] = linksIn("[G](G\u00e4rten.md)");
    expect(link && resolve(from, link, both)).toBe(whole);
  });

  it("is mended when the note gets another name", () => {
    const moved = (p: string) => (p === onDisk ? "brains/Work/Beete.md" : p);
    expect(
      mendLinks("[G](G\u00e4rten.md), [[G\u00e4rten]]", from, from, notes, notes.map(moved), moved),
    ).toEqual({ text: "[G](Beete.md), [[Beete]]", mended: 2 });
  });
});

describe("a link's title", () => {
  it("stays when the link is mended", () => {
    const moved = (p: string) => (p === "brains/Work/today.md" ? "brains/Work/day.md" : p);
    const after = NOTES.map(moved);
    const text = '[now](today.md#top "why I keep it") and [x](<today.md> "b")';
    expect(
      mendLinks(text, "brains/Work/plan.md", "brains/Work/plan.md", NOTES, after, moved),
    ).toEqual({
      text: '[now](day.md#top "why I keep it") and [x](day.md "b")',
      mended: 2,
    });
  });
});

describe("a text made to hold MY.UX up", () => {
  // each is read in a moment; gone through anew from every sign on, it would take from half a minute to hours
  it.each([
    ["brackets", "["],
    ["empty links", "[]("],
    ["links without an end", "[a](("],
    ["names without an end", "[[a#"],
    ["names with words, without an end", "[[a|b"],
    ["marks of code", "`"],
    ["blanks in a link", "[a](b", " ", "c)"],
    ["an import's end", "@a", "!", "a"],
  ])(
    "a line of nothing but %s is read",
    (_what, one, again = one, end = "x`") => {
      const line = one + again.repeat(Math.ceil(200_000 / again.length)) + end;
      linksIn(`${line}\n[plan](plan.md)\n`, true);
      expect(linksIn(`${line}\n\n[plan](plan.md)\n`).at(-1)?.target).toBe("plan.md");
    },
    60_000,
  );
});
