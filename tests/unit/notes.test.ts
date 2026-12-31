import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Refused } from "../../src/main/disk/guard";
import { pointedFrom } from "../../src/main/notes/measure";
import {
  allNotes,
  listBrains,
  listNotes,
  makeBrain,
  readNote,
  saveNote,
  searchNotes,
} from "../../src/main/notes/notes";

let home: string;
/** Rights are kept so on macOS and Linux alone, and hold nobody who may do everything. */
const noRights = process.platform === "win32" || process.getuid?.() === 0;

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "my-ux-notes-"));
  mkdirSync(path.join(home, "brains", "One", "Inner"), { recursive: true });
  mkdirSync(path.join(home, "brains", "One", ".git"), { recursive: true });
  mkdirSync(path.join(home, "parts"));
  writeFileSync(path.join(home, "brains", "One", "today.md"), "first");
  writeFileSync(path.join(home, "brains", "One", "Inner", "deep.md"), "deep");
  writeFileSync(path.join(home, "brains", "One", "picture.png"), new Uint8Array([137, 80, 0]));
  writeFileSync(path.join(home, "brains", "One", ".hidden.md"), "hidden");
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

describe("listing", () => {
  it("lists the brains, and a brain's notes and folders — nothing hidden, nothing else", async () => {
    expect(await listBrains(home)).toEqual(["One"]);
    const listed = await listNotes(home, "One");
    expect(listed.map(({ path, kind }) => ({ path, kind }))).toEqual([
      { path: "brains/One/Inner", kind: "folder" },
      { path: "brains/One/Inner/deep.md", kind: "note" },
      { path: "brains/One/today.md", kind: "note" },
    ]);
    // A note carries when it last changed; a folder does not.
    for (const entry of listed) {
      expect(typeof entry.changed).toBe(entry.kind === "note" ? "number" : "undefined");
    }
  });

  it.skipIf(noRights)("a folder that may not be read takes nothing from the others", async () => {
    mkdirSync(path.join(home, "brains", "Closed"));
    const closed = [path.join(home, "brains", "One", "Inner"), path.join(home, "brains", "Closed")];
    for (const folder of closed) chmodSync(folder, 0);
    try {
      expect((await listNotes(home, "One")).map((e) => e.path)).toEqual([
        "brains/One/Inner",
        "brains/One/today.md",
      ]);
      expect(await allNotes(home)).toEqual(["brains/One/today.md"]);
      // asked for itself, a brain that may not be read says so
      expect(await reasonOf(() => listNotes(home, "Closed"))).toContain("EACCES");
    } finally {
      for (const folder of closed) chmodSync(folder, 0o755);
    }
  });
});

describe("reading", () => {
  it("reads a note with its fingerprint", async () => {
    const note = await readNote(home, "brains/One/today.md");
    expect(note.text).toBe("first");
    expect(note.version).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses what is not a note, and what is not there", async () => {
    expect(await reasonOf(() => readNote(home, "brains/One/picture.png"))).toBe("not-a-note");
    expect(await reasonOf(() => readNote(home, "brains/One/none.md"))).toBe("missing");
    writeFileSync(path.join(home, "brains", "One", "binary.md"), new Uint8Array([104, 0]));
    expect(await reasonOf(() => readNote(home, "brains/One/binary.md"))).toBe("not-text");
  });
});

describe("saving", () => {
  it("saves over the version it read, and refuses a version the disk has moved past", async () => {
    const read = await readNote(home, "brains/One/today.md");
    const saved = await saveNote(home, "brains/One/today.md", "second", read.version);
    expect(readFileSync(path.join(home, "brains", "One", "today.md"), "utf8")).toBe("second");
    expect(saved.version).not.toBe(read.version);

    writeFileSync(path.join(home, "brains", "One", "today.md"), "written by someone else");
    expect(
      await reasonOf(() => saveNote(home, "brains/One/today.md", "third", saved.version)),
    ).toBe("changed");
    expect(readFileSync(path.join(home, "brains", "One", "today.md"), "utf8")).toBe(
      "written by someone else",
    );
  });

  it("makes a new note, never over one that exists or one that differs only in capitals", async () => {
    await saveNote(home, "brains/One/new.md", "new", null);
    expect(readFileSync(path.join(home, "brains", "One", "new.md"), "utf8")).toBe("new");
    expect(await reasonOf(() => saveNote(home, "brains/One/new.md", "again", null))).toBe("exists");
    expect(await reasonOf(() => saveNote(home, "brains/One/Today.md", "twin", null))).toMatch(
      /^(same-name|exists)$/,
    );
  });

  it("leaves nothing beside the note once saved", async () => {
    const read = await readNote(home, "brains/One/today.md");
    await saveNote(home, "brains/One/today.md", "second", read.version);
    expect(
      readdirSync(path.join(home, "brains", "One")).filter((n) => n.includes("myux-tmp")),
    ).toEqual([]);
  });

  it("of two saves based on the same version, takes the first and refuses the second", async () => {
    const { version } = await saveNote(home, "brains/One/two.md", "first\n", null);
    const both = await Promise.allSettled([
      saveNote(home, "brains/One/two.md", "mine\n", version),
      saveNote(home, "brains/One/two.md", "theirs\n", version),
    ]);
    expect(both.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect(readFileSync(path.join(home, "brains", "One", "two.md"), "utf8")).toBe("mine\n");
  });

  it("looks at the note again before each try: one changed while it was held is not written over", async () => {
    const file = path.join(home, "brains", "One", "held.md");
    const { version } = await saveNote(home, "brains/One/held.md", "first\n", null);
    const move = async () => {
      writeFileSync(file, "from outside\n");
      throw Object.assign(new Error("held"), { code: "EPERM" });
    };
    const refused = await reasonOf(() =>
      saveNote(home, "brains/One/held.md", "mine\n", version, { platform: "win32", move }),
    );
    expect(refused).toBe("changed");
    expect(readFileSync(file, "utf8")).toBe("from outside\n");
    expect(readdirSync(path.dirname(file)).filter((n) => n.includes("myux-tmp"))).toEqual([]);
  });

  it.skipIf(process.platform === "win32")("keeps who may read a note, and write it", async () => {
    const file = path.join(home, "brains", "One", "today.md");
    for (const mode of [0o600, 0o664]) {
      chmodSync(file, mode);
      const { version } = await readNote(home, "brains/One/today.md");
      await saveNote(home, "brains/One/today.md", `saved ${mode}`, version);
      expect(statSync(file).mode & 0o777).toBe(mode);
    }
  });

  it("keeps the mark some programs put before the first letter", async () => {
    const file = path.join(home, "brains", "One", "bom.md");
    writeFileSync(file, "\ufeffone\n");
    const { text, version } = await readNote(home, "brains/One/bom.md");
    const saved = await saveNote(home, "brains/One/bom.md", text.replace("one", "two"), version);
    expect(readFileSync(file, "utf8")).toBe("\ufefftwo\n");
    expect((await readNote(home, "brains/One/bom.md")).version).toBe(saved.version);
  });

  it.skipIf(process.platform === "win32")(
    "writes through a shortcut to another note, which stays one",
    async () => {
      const { version } = await saveNote(home, "brains/One/real.md", "one\n", null);
      symlinkSync("real.md", path.join(home, "brains", "One", "short.md"));
      await saveNote(home, "brains/One/short.md", "two\n", version);
      expect(lstatSync(path.join(home, "brains", "One", "short.md")).isSymbolicLink()).toBe(true);
      expect(readFileSync(path.join(home, "brains", "One", "real.md"), "utf8")).toBe("two\n");
    },
  );

  it("refuses a zero byte, a name no system can hold, and a way out", async () => {
    expect(await reasonOf(() => saveNote(home, "brains/One/zero.md", "a\u0000b", null))).toBe(
      "not-text",
    );
    expect(await reasonOf(() => saveNote(home, "brains/One/CON.md", "x", null))).toBe("name");
    expect(await reasonOf(() => saveNote(home, "brains/../outside.md", "x", null))).toBe("outside");
  });
});

describe("making a brain", () => {
  it("makes an empty brain, never over one that exists or one differing only in capitals", async () => {
    expect(await makeBrain(home, "Two")).toBe("Two");
    expect(await listBrains(home)).toEqual(["One", "Two"]);
    expect(await reasonOf(() => makeBrain(home, "Two"))).toBe("exists");
    expect(await reasonOf(() => makeBrain(home, "one"))).toMatch(/^(same-name|exists)$/);
    expect(await reasonOf(() => makeBrain(home, "../Out"))).toBe("name");
    // a folder inside a brain is none
    expect(await reasonOf(() => makeBrain(home, "One/Two"))).toBe("name");
    expect(await reasonOf(() => makeBrain(home, "CON"))).toBe("name");
  });
});

describe("searching, and what points where", () => {
  beforeEach(() => {
    mkdirSync(path.join(home, "brains", "Two"));
    writeFileSync(
      path.join(home, "brains", "One", "plan.md"),
      "# Plan\nsee [deep](Inner/deep.md)\nThe look is decided.\n",
    );
    writeFileSync(
      path.join(home, "brains", "Two", "other.md"),
      "points at [[deep]] and [plan](../One/plan.md)\n",
    );
  });

  it("lists every note of the home", async () => {
    expect(await allNotes(home)).toEqual([
      "brains/One/Inner/deep.md",
      "brains/One/plan.md",
      "brains/One/today.md",
      "brains/Two/other.md",
    ]);
  });

  it("finds words in names and in text, with the line", async () => {
    expect(await searchNotes(home, "decided")).toEqual([
      { path: "brains/One/plan.md", line: 3, text: "The look is decided." },
    ]);
    expect((await searchNotes(home, "deep")).map((h) => [h.path, h.line])).toEqual([
      ["brains/One/Inner/deep.md", 0],
      ["brains/One/Inner/deep.md", 1],
      ["brains/One/plan.md", 2],
      ["brains/Two/other.md", 1],
    ]);
    expect(await searchNotes(home, "x")).toEqual([]);
  });

  it("finds a letter such as ä however it is written, on disk and in a text", async () => {
    // as macOS's own programs name a file: the letter, and its dots after it
    writeFileSync(path.join(home, "brains", "Two", "Ga\u0308rten.md"), "Die Ba\u0308ume\n");
    const found = async (words: string) =>
      (await searchNotes(home, words)).map((h) => [path.basename(h.path).length, h.line]);
    expect(await found("g\u00e4rten")).toEqual([[10, 0]]);
    expect(await found("ga\u0308rten")).toEqual([[10, 0]]);
    expect(await found("B\u00c4UME")).toEqual([[10, 1]]);
  });

  it("finds every note that points at one, by path or by name", async () => {
    expect(await pointedFrom(home, "brains/One/Inner/deep.md")).toEqual([
      { path: "brains/One/plan.md", line: 2 },
      { path: "brains/Two/other.md", line: 1 },
    ]);
    expect(await pointedFrom(home, "brains/One/plan.md")).toEqual([
      { path: "brains/Two/other.md", line: 1 },
    ]);
    expect(await reasonOf(() => pointedFrom(home, "../out.md"))).toBe("outside");
  });
});
