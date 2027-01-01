import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { type readFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readKept } from "../../src/main/disk/kept";
import { onceFree, swapIn } from "../../src/main/disk/swap";

// A file written in whole: swapped in by one rename, tried again on Windows
// while the file is held, never leaving the aside file behind.

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "my-ux-swap-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const held = () => Object.assign(new Error("held"), { code: "EPERM" });

describe("what this computer keeps", () => {
  it("held for a moment, it is read again; never there, it is nothing yet", async () => {
    const file = path.join(dir, "written.json");
    expect(await readKept(file)).toBeNull();
    let refused = 0;
    const read = (async () => {
      if (++refused < 3) throw held();
      return '{"kept": true}';
    }) as unknown as typeof readFile;
    expect(await readKept(file, read)).toEqual({ kept: true });
  });

  it("there, and not to be read, it is said: never taken for empty", async () => {
    const read = (async () => {
      throw held();
    }) as unknown as typeof readFile;
    await expect(readKept(path.join(dir, "written.json"), read)).rejects.toThrow("held");
  });
});

describe("onceFree", () => {
  const anyNo = { isHeld: () => true };

  it("on Windows, a folder a program looks into goes into the bin a moment later", async () => {
    let refused = 0;
    const trash = async () => {
      // the bin says no without a code
      if (++refused < 4) throw new Error("Failed to move item to trash");
    };
    await onceFree(trash, { platform: "win32", ...anyNo });
    expect(refused).toBe(4);
  });

  it("elsewhere a no is a no at once, and so is one on Windows that is not of a thing held", async () => {
    let asked = 0;
    const no = async () => {
      asked++;
      throw new Error("no bin on that disk");
    };
    await expect(onceFree(no, { platform: "darwin", ...anyNo })).rejects.toThrow("no bin");
    await expect(onceFree(no, { platform: "win32" })).rejects.toThrow("no bin");
    expect(asked).toBe(2);
  });
});

describe("swapIn", () => {
  it("writes the file in whole, and leaves nothing beside it", async () => {
    const file = path.join(dir, "my.ux.json");
    await swapIn(`${file}.a.tmp`, file, "one\n");
    await swapIn(`${file}.b.tmp`, file, "two\n");
    expect(readFileSync(file, "utf8")).toBe("two\n");
    expect(readdirSync(dir)).toEqual(["my.ux.json"]);
  });

  it("on Windows, tries again while the file is held", async () => {
    const file = path.join(dir, "my.ux.json");
    let refused = 0;
    const move: typeof rename = async (from, to) => {
      if (refused++ < 3) throw held();
      return rename(from, to);
    };
    await swapIn(`${file}.a.tmp`, file, "kept\n", { platform: "win32", move });
    expect(refused).toBe(4);
    expect(readFileSync(file, "utf8")).toBe("kept\n");
  });

  it("elsewhere, or when it stays held, says so — and the aside file is gone", async () => {
    const file = path.join(dir, "my.ux.json");
    const never: typeof rename = async () => {
      throw held();
    };
    await expect(
      swapIn(`${file}.a.tmp`, file, "x", { platform: "darwin", move: never }),
    ).rejects.toThrow("held");
    await expect(
      swapIn(`${file}.b.tmp`, file, "x", { platform: "win32", move: never }),
    ).rejects.toThrow("held");
    expect(existsSync(file)).toBe(false);
    expect(readdirSync(dir)).toEqual([]);
  });

  describe.runIf(process.platform === "darwin")("on a Mac", () => {
    const TAGS = "com.apple.metadata:_kMDItemUserTags";
    const RED = '("Red\\n6")';
    const mac = (program: string, ...args: string[]) =>
      execFileSync(program, args, { encoding: "utf8" }).trim();
    const tagged = (name: string, mode = 0o644) => {
      const file = path.join(dir, name);
      writeFileSync(file, "one\n");
      mac("/usr/bin/xattr", "-w", TAGS, RED, file);
      chmodSync(file, mode);
      return file;
    };

    it("the coloured tags a file has in the Finder stay, and who may read it", async () => {
      // a name that begins like one of cp's own words is a name
      for (const [name, mode] of [
        ["plan.md", 0o644],
        ["-R only mine.md", 0o600],
        ["only to read.md", 0o444],
      ] as const) {
        const file = tagged(name, mode);
        await swapIn(path.join(dir, `.${name}.a.tmp`), file, "two\n");
        expect(readFileSync(file, "utf8")).toBe("two\n");
        expect(mac("/usr/bin/xattr", "-p", TAGS, file)).toBe(RED);
        expect(statSync(file).mode & 0o777).toBe(mode);
      }
      expect(readdirSync(dir)).toHaveLength(3);
    });

    it("one locked in the Finder is refused, and nothing is left beside it", async () => {
      const file = tagged("locked.md");
      mac("/usr/bin/chflags", "uchg", file);
      try {
        await expect(swapIn(`${file}.a.tmp`, file, "two\n")).rejects.toMatchObject({
          code: "EPERM",
        });
        expect(readdirSync(dir)).toEqual(["locked.md"]);
        expect(readFileSync(file, "utf8")).toBe("one\n");
      } finally {
        mac("/usr/bin/chflags", "nouchg", file);
      }
    });
  });
});
