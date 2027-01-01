import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Refused } from "../../src/main/disk/guard";
import { measure } from "../../src/main/notes/measure";
import {
  brainHolds,
  makeFolder,
  moveEntry,
  trashBrain,
  trashEntry,
} from "../../src/main/notes/moves";
import { listNotes, readNote, saveNote } from "../../src/main/notes/notes";
import { readsOf } from "./reads";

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

describe("a name changed in its capitals alone", () => {
  it("is changed, and nothing hidden is left", async () => {
    await moveEntry(home, "brains/Work/today.md", "brains/Work/Today.md");
    const names = readdirSync(at("brains/Work"));
    expect(names).toContain("Today.md");
    expect(names).not.toContain("today.md");
    expect(names.filter((n) => n.startsWith("."))).toEqual([]);
  });

  it("where the disk holds both, neither is written over", async () => {
    writeFileSync(at("brains/Work/Today.md"), "Another.\n");
    // a disk that does not tell capitals apart has one of them only: nothing to refuse there
    if (readdirSync(at("brains/Work")).filter((n) => /^today\.md$/i.test(n)).length < 2) return;
    expect(
      await reasonOf(() => moveEntry(home, "brains/Work/today.md", "brains/Work/Today.md")),
    ).toBe("exists");
    expect(read("brains/Work/Today.md")).toBe("Another.\n");
    expect(read("brains/Work/today.md")).toBe("Today.\n");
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

describe("several at once, and somebody else at work", () => {
  it("two of one name into one folder: the first goes in, the second is refused, and both are there", async () => {
    mkdirSync(at("brains/Work/All"));
    writeFileSync(at("brains/Work/Ideas/today.md"), "Another today.\n");
    const both = await Promise.allSettled([
      moveEntry(home, "brains/Work/today.md", "brains/Work/All/today.md"),
      moveEntry(home, "brains/Work/Ideas/today.md", "brains/Work/All/today.md"),
    ]);
    expect(both.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect(read("brains/Work/All/today.md")).toBe("Today.\n");
    expect(read("brains/Work/Ideas/today.md")).toBe("Another today.\n");
  });

  it("two that one note links to: it leads to both, where they stand now", async () => {
    mkdirSync(at("brains/Work/All"));
    writeFileSync(at("brains/Work/list.md"), "[plan](plan.md)\n[colours](Ideas/colours.md)\n");
    await Promise.all([
      moveEntry(home, "brains/Work/plan.md", "brains/Work/All/plan.md"),
      moveEntry(home, "brains/Work/Ideas/colours.md", "brains/Work/All/colours.md"),
    ]);
    expect(read("brains/Work/list.md")).toBe("[plan](All/plan.md)\n[colours](All/colours.md)\n");
  });

  it("one made at the new place while the home is read is never written over", async () => {
    let tries = 0;
    const move = async () => {
      // held for a moment, as on Windows, and somebody else writes a note there meanwhile
      if (!tries++) writeFileSync(at("brains/Work/day.md"), "Theirs.\n");
      throw Object.assign(new Error("held"), { code: "EPERM" });
    };
    const refused = await reasonOf(() =>
      moveEntry(home, "brains/Work/today.md", "brains/Work/day.md", undefined, {
        platform: "win32",
        move,
      }),
    );
    expect(refused).toBe("exists");
    expect(tries).toBe(1);
    expect(read("brains/Work/day.md")).toBe("Theirs.\n");
    expect(read("brains/Work/today.md")).toBe("Today.\n");
    expect(read("brains/Work/plan.md")).toContain("[[today]]");
  });

  it("one that links to the other: the link leads from where the one stands to where the other does", async () => {
    mkdirSync(at("brains/Work/All"));
    writeFileSync(at("brains/Work/list.md"), "[plan](plan.md)\n");
    await Promise.all([
      moveEntry(home, "brains/Work/plan.md", "brains/Work/All/plan.md"),
      moveEntry(home, "brains/Work/list.md", "brains/Work/Ideas/list.md"),
    ]);
    expect(read("brains/Work/Ideas/list.md")).toBe("[plan](../All/plan.md)\n");
  });

  it("a save under way when a note moves is finished first: one note, with the words saved", async () => {
    const { version } = await readNote(home, "brains/Work/today.md");
    let tries = 0;
    const saved = saveNote(home, "brains/Work/today.md", "Saved.\n", version, {
      platform: "win32",
      // held for about a third of a second, as on Windows
      move: async (from, to) => {
        if (tries++ < 5) throw Object.assign(new Error("held"), { code: "EPERM" });
        return rename(from, to);
      },
    });
    await Promise.all([saved, moveEntry(home, "brains/Work/today.md", "brains/Work/day.md")]);
    expect(read("brains/Work/day.md")).toBe("Saved.\n");
    expect(existsSync(at("brains/Work/today.md"))).toBe(false);
  });

  it("a note somebody else writes meanwhile keeps their words, and its link leads", async () => {
    let wrote = 0;
    const done = await moveEntry(
      home,
      "brains/Work/Ideas/colours.md",
      "brains/Work/Ideas/palette.md",
      () => {
        // the first is written: the second is changed before its turn
        if (!wrote++)
          writeFileSync(at("brains/Work/plan.md"), "New. [colours](Ideas/colours.md)\n");
      },
    );
    expect(read("brains/Work/plan.md")).toBe("New. [palette](Ideas/palette.md)\n");
    expect(done).toEqual({
      path: "brains/Work/Ideas/palette.md",
      links: 2,
      notes: ["brains/Logs/one.md", "brains/Work/plan.md"],
    });
  });

  it("one whose links could not be mended is named; one that is gone is not", async () => {
    writeFileSync(at("brains/Work/way.md"), "[colours](Ideas/colours.md)\n");
    let wrote = 0;
    const done = await moveEntry(
      home,
      "brains/Work/Ideas/colours.md",
      "brains/Work/Ideas/palette.md",
      () => {
        if (wrote++) return;
        writeFileSync(at("brains/Work/plan.md"), new Uint8Array([104, 0]));
        rmSync(at("brains/Work/way.md"));
      },
    );
    expect(done.left).toEqual(["brains/Work/plan.md"]);
    expect(done.notes).toEqual(["brains/Logs/one.md"]);
  });

  describe("of what is remembered of the notes", () => {
    const to = ["brains/Work/Ideas/colours.md", "brains/Work/Ideas/palette.md"] as const;
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60_000 });
      await measure(home);
    });
    afterEach(() => void vi.useRealTimers());

    it("only the notes with a link to be written are opened", async () => {
      const opened = readsOf(home);
      expect((await moveEntry(home, ...to)).links).toBe(2);
      expect([...new Set(opened())]).toEqual(["brains/Logs/one.md", "brains/Work/plan.md"]);
    });

    it("a link written since, in a note as long as it was and put back with its old time, is mended", async () => {
      const text = "[colours](Ideas/colours.md)\n";
      writeFileSync(at("brains/Work/late.md"), "x".repeat(text.length));
      utimesSync(at("brains/Work/late.md"), 1000, 1000);
      await measure(home);
      writeFileSync(at("brains/Work/late.md"), text);
      utimesSync(at("brains/Work/late.md"), 1000, 1000);
      await moveEntry(home, ...to);
      expect(read("brains/Work/late.md")).toBe("[palette](Ideas/palette.md)\n");
    });

    it("a note the computer held for a moment is asked again after the move, and its link mended", async () => {
      // written anew, so that it has to be read, and held both times before the move
      writeFileSync(at("brains/Work/plan.md"), "New. [colours](Ideas/colours.md)\n");
      let held = 0;
      readsOf(home, (note) => {
        if (note === "brains/Work/plan.md" && held++ < 2)
          throw Object.assign(new Error("held"), { code: "EBUSY" });
      });
      const done = await moveEntry(home, ...to);
      expect(held).toBeGreaterThan(2);
      expect(read("brains/Work/plan.md")).toBe("New. [palette](Ideas/palette.md)\n");
      expect(done.left).toBeUndefined();
    });
  });

  it("a path too long somewhere else holds nothing up", async () => {
    const far = `brains/Logs/${"a".repeat(100)}/${"b".repeat(100)}`;
    mkdirSync(at(far), { recursive: true });
    writeFileSync(at(`${far}/far.md`), "Far.\n");
    await moveEntry(home, "brains/Work/today.md", "brains/Work/day.md");
    expect(read("brains/Work/day.md")).toBe("Today.\n");
    // and moved where it is shorter, it may go too
    expect(
      await reasonOf(() => moveEntry(home, `brains/Logs/${"a".repeat(100)}`, "brains/Work/A")),
    ).toBe(null);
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

  it("a brain, whole: what goes along is counted first, and only a brain goes", async () => {
    const binned: string[] = [];
    const toBin = async (full: string) => {
      binned.push(full);
    };
    mkdirSync(at("brains/Work/.git/objects"), { recursive: true });
    writeFileSync(at("brains/Work/.git/objects/ab"), "x");
    writeFileSync(at("brains/Work/Ideas/sketch.png"), "x");
    writeFileSync(at("brains/Logs/one.md"), "On [the plan](../Work/plan.md), and [[colours]].\n");
    writeFileSync(at("brains/Logs/two.md"), "Alone.\n");
    writeFileSync(at("AGENTS.md"), "Always: @brains/Work/today.md\n");
    expect(await brainHolds(home, "Work")).toEqual({
      notes: 3,
      others: 1,
      git: true,
      pointing: 2,
    });
    expect(await trashBrain(home, "Work", toBin)).toBe("Work");
    expect(binned).toEqual([at("brains/Work")]);
    for (const name of ["None", "", "..", ".", "Work/Ideas", "../brains"]) {
      expect(await reasonOf(() => trashBrain(home, name, toBin))).toBe("missing");
    }
    expect(binned).toHaveLength(1);
    // gone, a brain is missing: said, never a failure of the engine
    expect(await reasonOf(() => listNotes(home, "None"))).toBe("missing");
  });
});
