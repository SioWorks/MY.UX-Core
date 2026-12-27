import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  clashes,
  isSafeName,
  NOTE_LIMIT,
  namesOf,
  Refused,
  textOf,
  versionOf,
  within,
} from "../../src/main/disk/guard";

function reason(work: () => unknown): string | null {
  try {
    work();
    return null;
  } catch (error) {
    return error instanceof Refused ? error.reason : String(error);
  }
}

async function reasonOf(work: () => Promise<unknown>): Promise<string | null> {
  try {
    await work();
    return null;
  } catch (error) {
    return error instanceof Refused ? error.reason : String(error);
  }
}

describe("names every system can hold", () => {
  it("takes ordinary names", () => {
    for (const name of ["today.md", "Work", "Ideen für 2027.md", "a-b_c (1).md", "日本.md"]) {
      expect(isSafeName(name), name).toBe(true);
    }
  });

  it("refuses what Windows forbids, hidden names and control characters", () => {
    for (const name of [
      "",
      "a:b.md",
      'say "hi".md',
      "a<b.md",
      "a>b.md",
      "a|b.md",
      "a?.md",
      "a*.md",
      "a\\b.md",
      "a/b.md",
      "ends with a dot.",
      "ends with a space ",
      ".git",
      ".hidden.md",
      "tab\there.md",
      "x".repeat(256),
    ]) {
      expect(isSafeName(name), JSON.stringify(name)).toBe(false);
    }
  });

  it("refuses Windows' reserved names, with or without an ending, in any case", () => {
    for (const name of ["CON", "con.md", "Nul.md", "PRN.txt", "aux", "COM1.md", "lpt9"]) {
      expect(isSafeName(name), name).toBe(false);
    }
    expect(isSafeName("console.md")).toBe(true);
    expect(isSafeName("COM10.md")).toBe(true);
  });
});

describe("paths inside the home", () => {
  it("splits a path written with /", () => {
    expect(namesOf("brains/Work/today.md")).toEqual(["brains", "Work", "today.md"]);
  });

  it("refuses ways out, empty steps and other systems' forms", () => {
    expect(reason(() => namesOf("../outside.md"))).toBe("outside");
    expect(reason(() => namesOf("brains/../../outside.md"))).toBe("outside");
    expect(reason(() => namesOf("/etc/hosts"))).toBe("outside");
    expect(reason(() => namesOf("brains//today.md"))).toBe("outside");
    expect(reason(() => namesOf("brains/./today.md"))).toBe("outside");
    expect(reason(() => namesOf(""))).toBe("outside");
    expect(reason(() => namesOf(`brains/${"a".repeat(200)}.md`))).toBe("too-long");
    expect(reason(() => namesOf("C:\\Windows\\win.ini"))).toBe("name");
    expect(reason(() => namesOf("brains\\Work\\today.md"))).toBe("name");
    expect(reason(() => namesOf("brains/.git/config"))).toBe("name");
  });
});

describe("following shortcuts", () => {
  const root = mkdtempSync(path.join(tmpdir(), "my-ux-guard-"));
  const home = path.join(root, "home");
  mkdirSync(path.join(home, "brains", "One"), { recursive: true });
  writeFileSync(path.join(root, "outside.md"), "not yours");
  writeFileSync(path.join(home, "brains", "One", "in.md"), "yours");
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("takes a note inside, and a new one in a folder inside", async () => {
    expect(await within(home, "brains/One/in.md")).toBe(path.join(home, "brains", "One", "in.md"));
    expect(await within(home, "brains/One/new.md")).toBe(
      path.join(home, "brains", "One", "new.md"),
    );
  });

  it("refuses a new note in a folder that does not exist", async () => {
    expect(await reasonOf(() => within(home, "brains/None/new.md"))).toBe("missing");
  });

  it.skipIf(process.platform === "win32")(
    "refuses a shortcut that points out of the home, to a note or to a folder",
    async () => {
      symlinkSync(path.join(root, "outside.md"), path.join(home, "brains", "One", "link.md"));
      symlinkSync(root, path.join(home, "brains", "One", "away"));
      expect(await reasonOf(() => within(home, "brains/One/link.md"))).toBe("outside");
      expect(await reasonOf(() => within(home, "brains/One/away/outside.md"))).toBe("outside");
      expect(await reasonOf(() => within(home, "brains/One/away/new.md"))).toBe("outside");
    },
  );
});

describe("text only", () => {
  it("reads UTF-8", () => {
    expect(textOf(new TextEncoder().encode("Grüße ✓"))).toBe("Grüße ✓");
  });

  it("refuses a zero byte, bytes that are not UTF-8, and too much", () => {
    expect(reason(() => textOf(new Uint8Array([104, 0, 105])))).toBe("not-text");
    expect(reason(() => textOf(new Uint8Array([0xff, 0xfe, 0x41])))).toBe("not-text");
    expect(reason(() => textOf(new Uint8Array(NOTE_LIMIT + 1).fill(97)))).toBe("too-large");
  });
});

describe("fingerprints and names that clash", () => {
  it("gives the same text the same fingerprint, and another text another", () => {
    const a = new TextEncoder().encode("one");
    expect(versionOf(a)).toBe(versionOf(new TextEncoder().encode("one")));
    expect(versionOf(a)).not.toBe(versionOf(new TextEncoder().encode("one ")));
  });

  it("finds a neighbour that differs only in capitals, or in how its letters are composed", () => {
    expect(clashes("Today.md", ["today.md"])).toBe(true);
    expect(clashes("café.md", ["cafe\u0301.md"])).toBe(true);
    expect(clashes("today.md", ["today.md"])).toBe(false);
    expect(clashes("tomorrow.md", ["today.md"])).toBe(false);
  });
});
