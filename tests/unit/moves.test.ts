import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Refused } from "../../src/main/guard";
import { makeFolder, moveEntry, trashEntry } from "../../src/main/moves";

let home: string;
const at = (relative: string) => path.join(home, ...relative.split("/"));
const read = (relative: string) => readFileSync(at(relative), "utf8");

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "my-ux-moves-"));
  mkdirSync(at("brains/Work/Ideas"), { recursive: true });
  mkdirSync(at("brains/Logs"), { recursive: true });
  writeFileSync(at("brains/Work/plan.md"), "See [colours](Ideas/colours.md#top) and [[today]].\n");
  writeFileSync(at("brains/Work/today.md"), "Today.\n");
  writeFileSync(
    at("brains/Work/Ideas/colours.md"),
    "Back to [the plan](../plan.md), [[today|the day]].\n",
  );
  writeFileSync(at("brains/Logs/one.md"), "From afar: [colours](../Work/Ideas/colours.md).\n");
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

describe("renaming a note", () => {
  it("mends every link that led to it — paths, names, from other brains — and keeps anchors and own words", async () => {
    const done = await moveEntry(
      home,
      "brains/Work/Ideas/colours.md",
      "brains/Work/Ideas/palette.md",
    );
    expect(done).toEqual({
      path: "brains/Work/Ideas/palette.md",
      links: 2,
      notes: ["brains/Logs/one.md", "brains/Work/plan.md"],
    });
    expect(read("brains/Work/plan.md")).toBe(
      "See [palette](Ideas/palette.md#top) and [[today]].\n",
    );
    expect(read("brains/Logs/one.md")).toBe("From afar: [palette](../Work/Ideas/palette.md).\n");
    expect(existsSync(at("brains/Work/Ideas/colours.md"))).toBe(false);
  });

  it("mends a name link with the new name", async () => {
    await moveEntry(home, "brains/Work/today.md", "brains/Work/day.md");
    expect(read("brains/Work/plan.md")).toBe("See [colours](Ideas/colours.md#top) and [[day]].\n");
    expect(read("brains/Work/Ideas/colours.md")).toBe(
      "Back to [the plan](../plan.md), [[day|the day]].\n",
    );
  });

  it("changes only capitals, on any disk", async () => {
    await moveEntry(home, "brains/Work/today.md", "brains/Work/Today.md");
    expect(read("brains/Work/Today.md")).toBe("Today.\n");
    expect(read("brains/Work/plan.md")).toContain("[[today]]");
  });
});

describe("moving", () => {
  it("a note: its own paths are written from where it stands now", async () => {
    await moveEntry(home, "brains/Work/Ideas/colours.md", "brains/Work/colours.md");
    expect(read("brains/Work/colours.md")).toBe(
      "Back to [the plan](plan.md), [[today|the day]].\n",
    );
    expect(read("brains/Work/plan.md")).toBe("See [colours](colours.md#top) and [[today]].\n");
    expect(read("brains/Logs/one.md")).toBe("From afar: [colours](../Work/colours.md).\n");
  });

  it("a folder, and every note in it; links inside it that still lead stay as they are", async () => {
    mkdirSync(at("brains/Work/Old"));
    const done = await moveEntry(home, "brains/Work/Ideas", "brains/Work/Old/Ideas");
    expect(done.notes.sort()).toEqual([
      "brains/Logs/one.md",
      "brains/Work/Old/Ideas/colours.md",
      "brains/Work/plan.md",
    ]);
    expect(read("brains/Work/plan.md")).toBe(
      "See [colours](Old/Ideas/colours.md#top) and [[today]].\n",
    );
    expect(read("brains/Work/Old/Ideas/colours.md")).toBe(
      "Back to [the plan](../../plan.md), [[today|the day]].\n",
    );
  });

  it("refuses what is there, a folder into itself, and anything outside a brain", async () => {
    expect(
      await reasonOf(() => moveEntry(home, "brains/Work/plan.md", "brains/Work/today.md")),
    ).toBe("exists");
    // a disk that ignores capitals sees it as there; one that does not, as differing only in capitals
    expect(["exists", "same-name"]).toContain(
      await reasonOf(() => moveEntry(home, "brains/Work/plan.md", "brains/Work/TODAY.md")),
    );
    expect(await reasonOf(() => moveEntry(home, "brains/Work/Ideas", "brains/Work/Ideas/In"))).toBe(
      "into-itself",
    );
    expect(await reasonOf(() => moveEntry(home, "brains/Work", "brains/Job"))).toBe("outside");
    expect(await reasonOf(() => moveEntry(home, "brains/Work/plan.md", "../plan.md"))).toBe(
      "outside",
    );
    expect(
      await reasonOf(() => moveEntry(home, "brains/Work/plan.md", "brains/Work/plan.txt")),
    ).toBe("not-a-note");
    expect(await reasonOf(() => moveEntry(home, "brains/Work/none.md", "brains/Work/x.md"))).toBe(
      "missing",
    );
    expect(
      await reasonOf(() => moveEntry(home, "brains/Work/plan.md", "brains/Work/No/plan.md")),
    ).toBe("missing");
    // a folder whose new place leaves a note inside it longer than a path may be
    mkdirSync(at("brains/Work/Big"));
    writeFileSync(at(`brains/Work/Big/${"x".repeat(10)}.md`), "");
    const far = `brains/Work/${"a".repeat(180)}`;
    expect(await reasonOf(() => moveEntry(home, "brains/Work/Big", far))).toBe("too-long");
  });
});

describe("folders and the bin", () => {
  it("makes a folder inside a brain, never over one, never a brain", async () => {
    expect(await makeFolder(home, "brains/Work/New")).toBe("brains/Work/New");
    expect(existsSync(at("brains/Work/New"))).toBe(true);
    expect(await reasonOf(() => makeFolder(home, "brains/Work/New"))).toBe("exists");
    expect(["exists", "same-name"]).toContain(
      await reasonOf(() => makeFolder(home, "brains/Work/ideas")),
    );
    expect(await reasonOf(() => makeFolder(home, "brains/Job"))).toBe("outside");
    expect(await reasonOf(() => makeFolder(home, "brains/Work/a:b"))).toBe("name");
  });

  it("hands a note or folder to the bin, and nothing outside a brain", async () => {
    const binned: string[] = [];
    const toBin = async (full: string) => {
      binned.push(full);
    };
    await trashEntry(home, "brains/Work/today.md", toBin);
    await trashEntry(home, "brains/Work/Ideas", toBin);
    expect(binned).toEqual([at("brains/Work/today.md"), at("brains/Work/Ideas")]);
    expect(await reasonOf(() => trashEntry(home, "brains/Work", toBin))).toBe("outside");
    expect(await reasonOf(() => trashEntry(home, "brains/Work/none.md", toBin))).toBe("missing");
  });
});
