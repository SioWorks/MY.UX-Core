import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Refused } from "../../src/main/disk/guard";
import {
  currentHome,
  makeHome,
  openHome,
  readChoices,
  readyHome,
  setColour,
  switchPart,
} from "../../src/main/home/home";
import * as notes from "../../src/main/notes/notes";

// THE HOME, and the file that marks it: there, gone, or not to be read; made, or refused by the computer.

const asked = vi.hoisted(() => ({ root: "", answer: "" }));
vi.mock("electron", () => ({
  app: { getPath: (name: string) => `${asked.root}/${name}` },
  dialog: {
    showSaveDialog: async () => ({ canceled: false, filePath: asked.answer }),
    showOpenDialog: async () => ({ canceled: false, filePaths: [asked.answer] }),
  },
}));

let home: string;
const mark = () => path.join(home, "my.ux.json");
const WHOLE = '{\n  "format": 1,\n  "off": ["logs"]\n}\n';
const CONFLICT = WHOLE.replace(
  '  "off": ["logs"]\n',
  '<<<<<<< HEAD\n  "off": ["logs"]\n=======\n  "off": []\n>>>>>>> theirs\n',
);

beforeEach(() => {
  asked.root = mkdtempSync(path.join(tmpdir(), "my-ux-home-"));
  home = path.join(asked.root, "Mine");
  mkdirSync(path.join(asked.root, "userData"));
  writeFileSync(path.join(asked.root, "userData", "computer.json"), JSON.stringify({ home }));
  mkdirSync(home);
  writeFileSync(mark(), WHOLE);
  asked.answer = home;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(asked.root, { recursive: true, force: true });
});

const reasonOf = (work: Promise<unknown>) =>
  work.then(
    () => null,
    (error) => (error instanceof Refused ? error.reason : String(error)),
  );

test("a home that is there is ready; one that is gone is missing", async () => {
  expect(await currentHome()).toMatchObject({ state: "ready", path: home, name: "Mine" });
  rmSync(home, { recursive: true });
  expect(await currentHome()).toEqual({ state: "missing", path: home });
  expect(await readyHome()).toBeNull();
});

test("a my.ux.json that cannot be read is said to be there, and nothing is written over it", async () => {
  for (const text of [CONFLICT, WHOLE.slice(0, 20), "", "[]", "{}"]) {
    writeFileSync(mark(), text);
    expect(await currentHome()).toEqual({ state: "unreadable", path: home });
    // the notes are asked for and saved all the same: only the choices wait
    expect(await readyHome()).toBe(home);
    expect(await reasonOf(readChoices(home))).toBe("unreadable");
    expect(await reasonOf(switchPart(home, "logs", true))).toBe("unreadable");
    expect(await openHome(null)).toEqual({ ok: false, reason: "unreadable" });
    expect(readFileSync(mark(), "utf8")).toBe(text);
  }
  writeFileSync(mark(), WHOLE);
  expect((await readChoices(home)).off).toEqual(["logs"]);
});

test("the mark some programs put before the first letter does no harm", async () => {
  writeFileSync(mark(), `\ufeff${WHOLE}`);
  expect(await currentHome()).toMatchObject({ state: "ready" });
  expect((await switchPart(home, "github", false)).off).toEqual(["github", "logs"]);
});

test("a home whose folders cannot be made opens; what is asked of them says so itself", async () => {
  // a file where the folder should be
  writeFileSync(path.join(home, "parts"), "x");
  expect(await currentHome()).toMatchObject({ state: "ready" });
  // opened by hand, the computer's no is said
  expect(await openHome(null)).toEqual({ ok: false, reason: "computer" });
});

test("a new home the computer refuses is said, and the next try finds the folder as this one did", async () => {
  // a file stands where a folder on the way should be
  writeFileSync(path.join(asked.root, "file"), "x");
  asked.answer = path.join(asked.root, "file", "New");
  expect(await makeHome(null)).toEqual({ ok: false, reason: "computer" });

  asked.answer = path.join(asked.root, "New");
  const full = Object.assign(new Error("no space left"), { code: "ENOSPC" });
  vi.spyOn(notes, "saveNote").mockRejectedValue(full);
  expect(await makeHome(null)).toEqual({ ok: false, reason: "computer" });
  expect(readdirSync(asked.answer)).toEqual([]);
  vi.restoreAllMocks();
  expect(await makeHome(null)).toMatchObject({ ok: true });
  expect(existsSync(path.join(asked.answer, "AGENTS.md"))).toBe(true);
});

test("a home that is no home, and a colour for what is not there, are refused", async () => {
  rmSync(mark());
  expect(await openHome(null)).toEqual({ ok: false, reason: "not-a-home" });
  writeFileSync(mark(), WHOLE);
  mkdirSync(path.join(home, "brains", "One"), { recursive: true });
  expect(await reasonOf(setColour(home, "brains/One/none.md", {}))).toBe("missing");
});
