import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { gitHubRoom, leavesOut, makeGitHubRoom, withApart } from "../../src/main/github/room";

// The repositories' room in a home: the folder, the list, and the line that keeps them out of
// the home's own git — made where missing, and nothing that is there touched.

let home: string;
beforeEach(() => {
  home = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-github-")));
  mkdirSync(path.join(home, "brains"));
  mkdirSync(path.join(home, "parts"));
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

const ignore = () => path.join(home, ".gitignore");
const list = () => path.join(home, "parts", "github", "github.json");
const empty = { format: 1, repositories: [] };

describe("the line in .gitignore", () => {
  test("is known in every way git takes it, the last word counting", () => {
    for (const line of ["/github/", "github/", "github", "/github", "/github/*"])
      expect(leavesOut(`node_modules/\n${line}\n`), line).toBe(true);
    for (const text of ["", "my-github/", "# github/", "github/one/", "/github/\n!/github/"])
      expect(leavesOut(text), text).toBe(false);
    expect(leavesOut("!github/\r\ngithub/\r\n")).toBe(true);
  });

  test("goes to the end, once, in the file's own line ends", () => {
    expect(withApart("")).toBe("/github/\n");
    expect(withApart(".DS_Store\n")).toBe(".DS_Store\n/github/\n");
    expect(withApart(".DS_Store")).toBe(".DS_Store\n/github/\n");
    expect(withApart("a\r\nb")).toBe("a\r\nb\r\n/github/\r\n");
    expect(withApart(withApart("a\n"))).toBe("a\n/github/\n");
  });
});

describe("the room", () => {
  test("in a home without git: the folder and the empty list, and no hidden file", async () => {
    expect(await gitHubRoom(home)).toEqual({ folder: false, list: false, apart: null });
    expect(await makeGitHubRoom(home)).toEqual({ folder: true, list: true, apart: null });
    expect(JSON.parse(readFileSync(list(), "utf8"))).toEqual(empty);
    expect(readdirSync(home).sort()).toEqual(["brains", "github", "parts"]);
    expect(readdirSync(path.join(home, "github"))).toEqual([]);
  });

  test("in a home that is in git: the line too, after what stood there", async () => {
    mkdirSync(path.join(home, ".git"));
    writeFileSync(ignore(), ".DS_Store\nThumbs.db\n");
    expect(await gitHubRoom(home)).toEqual({ folder: false, list: false, apart: false });
    expect(await makeGitHubRoom(home)).toEqual({ folder: true, list: true, apart: true });
    expect(readFileSync(ignore(), "utf8")).toBe(".DS_Store\nThumbs.db\n/github/\n");
    expect(readdirSync(home).filter((n) => n.includes("myux-tmp"))).toEqual([]);
  });

  test("in a home that is a folder of a larger repository: the line in the home's own file", async () => {
    mkdirSync(path.join(home, ".git"));
    const inner = path.join(home, "inner");
    mkdirSync(path.join(inner, "parts"), { recursive: true });
    expect(await makeGitHubRoom(inner)).toEqual({ folder: true, list: true, apart: true });
    expect(readFileSync(path.join(inner, ".gitignore"), "utf8")).toBe("/github/\n");
    expect(existsSync(ignore())).toBe(false);
  });

  test("made twice, nothing that is there changes", async () => {
    mkdirSync(path.join(home, ".git"));
    await makeGitHubRoom(home);
    const kept = '{ "format": 1, "github": [{ "name": "Garden" }] }';
    writeFileSync(list(), kept);
    mkdirSync(path.join(home, "github", "Garden"));
    await makeGitHubRoom(home);
    expect(readFileSync(list(), "utf8")).toBe(kept);
    expect(readFileSync(ignore(), "utf8")).toBe("/github/\n");
    expect(readdirSync(path.join(home, "github"))).toEqual(["Garden"]);
  });

  test("refused where a file has the folder's name, and where a neighbour differs only in capitals", async () => {
    writeFileSync(path.join(home, "github"), "mine");
    await expect(makeGitHubRoom(home)).rejects.toMatchObject({ reason: "exists" });
    rmSync(path.join(home, "github"));
    mkdirSync(path.join(home, "GitHub"));
    // a system that takes the two for one has its folder already; one that does not is refused a second
    if (existsSync(path.join(home, "github"))) await makeGitHubRoom(home);
    else await expect(makeGitHubRoom(home)).rejects.toMatchObject({ reason: "same-name" });
    expect(readdirSync(home).filter((n) => n.toLowerCase() === "github")).toEqual(["GitHub"]);
  });

  test("a .gitignore that is no text is refused, and nothing is made", async () => {
    mkdirSync(path.join(home, ".git"));
    writeFileSync(ignore(), Buffer.from([0xff, 0xfe, 0x61, 0x00]));
    expect((await gitHubRoom(home)).apart).toBe(false);
    await expect(makeGitHubRoom(home)).rejects.toMatchObject({ reason: "not-text" });
    expect(existsSync(path.join(home, "github"))).toBe(false);
  });

  // making a shortcut on Windows needs rights a plain account lacks
  test.skipIf(process.platform === "win32")(
    "a shortcut out of the home is not followed",
    async () => {
      const elsewhere = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-elsewhere-")));
      try {
        symlinkSync(elsewhere, path.join(home, "github"));
        await expect(makeGitHubRoom(home)).rejects.toMatchObject({ reason: "outside" });
        rmSync(path.join(home, "github"));
        mkdirSync(path.join(home, ".git"));
        writeFileSync(path.join(elsewhere, "ignore"), "a\n");
        symlinkSync(path.join(elsewhere, "ignore"), ignore());
        await expect(makeGitHubRoom(home)).rejects.toMatchObject({ reason: "outside" });
        expect(readFileSync(path.join(elsewhere, "ignore"), "utf8")).toBe("a\n");
      } finally {
        rmSync(elsewhere, { recursive: true, force: true });
      }
    },
  );
});
