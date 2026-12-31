import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Refused } from "../../src/main/disk/guard";
import {
  AGENTS,
  CLAUDE,
  foundationSet,
  makeFoundation,
  readFoundation,
} from "../../src/main/notes/foundation";
import { pointedFrom } from "../../src/main/notes/measure";
import { moveEntry } from "../../src/main/notes/moves";
import { allNotes } from "../../src/main/notes/notes";

let home: string;
const at = (relative: string) => path.join(home, ...relative.split("/"));

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "my-ux-foundation-"));
  mkdirSync(at("brains/Rules"), { recursive: true });
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

async function reasonOf(work: () => Promise<unknown>): Promise<string | null> {
  try {
    await work();
    return null;
  } catch (error) {
    return error instanceof Refused ? error.reason : String(error);
  }
}

describe("making a foundation", () => {
  it("writes AGENTS.md with the home's rules and CLAUDE.md bringing them in", async () => {
    expect(await readFoundation(home)).toEqual([]);
    expect(await makeFoundation(home)).toEqual(["CLAUDE.md", "AGENTS.md"]);
    expect(readFileSync(at("CLAUDE.md"), "utf8")).toBe(CLAUDE);
    expect(readFileSync(at("AGENTS.md"), "utf8")).toBe(AGENTS);
    expect(await readFoundation(home)).toEqual([
      { path: "CLAUDE.md", inside: true, there: true, words: 1, by: null, depth: 0 },
      {
        path: "AGENTS.md",
        inside: true,
        there: true,
        words: expect.any(Number),
        by: "CLAUDE.md",
        depth: 1,
      },
    ]);
  });

  it("never writes over one that is there", async () => {
    writeFileSync(at("CLAUDE.md"), "mine\n");
    expect(await reasonOf(() => makeFoundation(home))).toBe("exists");
    expect(readFileSync(at("CLAUDE.md"), "utf8")).toBe("mine\n");
  });
});

describe("a foundation of the person's own shape", () => {
  it("a CLAUDE.local.md alone is no foundation yet: one is made beside it", async () => {
    writeFileSync(at("CLAUDE.local.md"), "Mine.\n");
    await makeFoundation(home);
    expect(readFileSync(at("CLAUDE.local.md"), "utf8")).toBe("Mine.\n");
    expect((await readFoundation(home)).map((f) => f.path)).toEqual([
      "CLAUDE.md",
      "AGENTS.md",
      "CLAUDE.local.md",
    ]);
  });

  it.skipIf(process.platform === "win32")(
    "a CLAUDE.md that leads out of the home is named, never opened, and stops nothing",
    async () => {
      writeFileSync(at("AGENTS.md"), AGENTS);
      const outside = mkdtempSync(path.join(tmpdir(), "my-ux-outside-"));
      writeFileSync(path.join(outside, "CLAUDE.md"), "Not here.\n");
      symlinkSync(path.join(outside, "CLAUDE.md"), at("CLAUDE.md"));
      const files = await readFoundation(home);
      expect(files.map((f) => [f.path, f.inside, f.words === null])).toEqual([
        ["CLAUDE.md", false, true],
        ["AGENTS.md", true, false],
      ]);
      expect([...(await foundationSet(home))]).toEqual(["AGENTS.md"]);
      rmSync(outside, { recursive: true, force: true });
    },
  );
});

describe("reading the foundation", () => {
  it("follows imports four deep, each file once, naming what is missing and what lies outside", async () => {
    writeFileSync(at("CLAUDE.md"), "@AGENTS.md\n@~/.claude/mine.md\n");
    writeFileSync(at("AGENTS.md"), "Rules: @brains/Rules/how\\ we\\ work.md and @gone.md\n");
    writeFileSync(at("brains/Rules/how we work.md"), "one two three @../../AGENTS.md @a.md\n");
    for (const [name, next] of [
      ["a", "b"],
      ["b", "c"],
      ["c", "d"],
      ["d", "e"],
    ]) {
      writeFileSync(at(`brains/Rules/${name}.md`), `@${next}.md\n`);
    }
    expect(
      (await readFoundation(home)).map((f) => [f.path, f.there, f.inside, f.by, f.depth]),
    ).toEqual([
      ["CLAUDE.md", true, true, null, 0],
      ["AGENTS.md", true, true, "CLAUDE.md", 1],
      ["brains/Rules/how we work.md", true, true, "AGENTS.md", 2],
      ["brains/Rules/a.md", true, true, "brains/Rules/how we work.md", 3],
      ["brains/Rules/b.md", true, true, "brains/Rules/a.md", 4],
      ["gone.md", false, true, "AGENTS.md", 2],
      ["~/.claude/mine.md", false, false, "CLAUDE.md", 1],
    ]);
    expect([...(await foundationSet(home))]).toEqual([
      "CLAUDE.md",
      "AGENTS.md",
      "brains/Rules/how we work.md",
      "brains/Rules/a.md",
      "brains/Rules/b.md",
    ]);
  });

  it("a file whose brain is gone is missing from the home, not outside it", async () => {
    writeFileSync(at("AGENTS.md"), "@brains/Gone/deep/rules.md @../elsewhere.md\n");
    expect((await readFoundation(home)).map((f) => [f.path, f.there, f.inside])).toEqual([
      ["AGENTS.md", true, true],
      ["brains/Gone/deep/rules.md", false, true],
      ["../elsewhere.md", false, false],
    ]);
  });

  it("counts the top's notes among every note, and imports among what points to a note", async () => {
    writeFileSync(at("CLAUDE.md"), "@AGENTS.md\n");
    writeFileSync(at("AGENTS.md"), "@brains/Rules/rules.md\n");
    writeFileSync(at("brains/Rules/rules.md"), "the rules\n");
    writeFileSync(at("brains/Rules/other.md"), "not an import: @rules.md\n");
    expect(await allNotes(home)).toEqual([
      "AGENTS.md",
      "CLAUDE.md",
      "brains/Rules/other.md",
      "brains/Rules/rules.md",
    ]);
    expect(await pointedFrom(home, "brains/Rules/rules.md", await foundationSet(home))).toEqual([
      { path: "AGENTS.md", line: 1 },
    ]);
  });

  it("a rules note renamed or moved: the import that brings it in follows", async () => {
    writeFileSync(at("CLAUDE.md"), "@AGENTS.md\n");
    writeFileSync(at("AGENTS.md"), "Read @brains/Rules/how\\ we\\ work.md.\n");
    writeFileSync(at("brains/Rules/how we work.md"), "the rules\n");
    const done = await moveEntry(home, "brains/Rules/how we work.md", "brains/Rules/the rules.md");
    expect(done).toMatchObject({ links: 1, notes: ["AGENTS.md"] });
    expect(readFileSync(at("AGENTS.md"), "utf8")).toBe("Read @brains/Rules/the\\ rules.md.\n");
    expect((await readFoundation(home)).map((f) => f.path)).toContain("brains/Rules/the rules.md");
  });
});
