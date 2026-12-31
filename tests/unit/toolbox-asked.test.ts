import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { LookedAt } from "../../src/shared/borrowed";
import { CHANNEL, type Result } from "../../src/shared/bridge";
import type { Toolbox } from "../../src/shared/skills";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { madeUpComputer, skillText } from "../skills/places";

// THE TOOLBOX AS THE WINDOW ASKS FOR IT: the requests themselves, answered on a made-up computer with a
// made-up GitHub, Electron stood in for. How often Claude's program is started, and git, is counted here.

const engine = vi.hoisted(() => ({
  home: "",
  answers: new Map<string, (...handed: unknown[]) => unknown>(),
  /** What Claude's program says, how often it was started, and which repositories git fetched. */
  claude: "[]",
  started: 0,
  fetched: [] as string[],
  /** What each start does at its end: what it looked at last is cleared away. */
  ends: [] as (() => void)[],
}));
vi.mock("electron", () => ({
  app: { on: (_: string, work: () => void) => engine.ends.push(work), getPath: () => engine.home },
  shell: {
    openExternal: async () => {},
    trashItem: async (full: string) => rmSync(full, { recursive: true }),
  },
  ipcMain: {
    handle: (channel: string, work: (...handed: unknown[]) => unknown) =>
      engine.answers.set(channel, work),
  },
  BrowserWindow: { fromWebContents: () => ({}), getAllWindows: () => [] },
}));
vi.mock("../../src/main/home/home", () => ({ readyHome: async () => engine.home }));
vi.mock("../../src/main/programs/programs", async (load) => {
  const real = await load<typeof import("../../src/main/programs/programs")>();
  const askProgram: typeof real.askProgram = async (program, args, asking) => {
    // each state that is fetched has a scratch repository of its own, that is told where it is from
    if (args.includes("remote")) engine.fetched.push(args.at(-1)?.split("/").at(-1) ?? "");
    if (args[0] !== "plugin") return real.askProgram(program, args, asking);
    engine.started++;
    return { code: 0, out: engine.claude, said: "" };
  };
  return { ...real, askProgram };
});

// git itself runs, several times in each
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

let github: MadeUpGitHub;
let root: string;
let places: string;
const before = { ...process.env };
/** The engine as a start of MY.UX finds it: it knows nothing but what lies on the disk. */
async function start(): Promise<void> {
  vi.resetModules();
  const { answerSkills } = await import("../../src/main/bridge/skills");
  answerSkills({ wrote: async () => {} } as never, path.join(root, "news.json"));
}
const page = {};
async function ask<T>(channel: string, ...handed: unknown[]): Promise<Result<T>> {
  const event = { sender: { mainFrame: page }, senderFrame: page };
  return (await engine.answers.get(channel)?.(event, ...handed)) as Result<T>;
}
async function right<T>(channel: string, ...handed: unknown[]): Promise<T> {
  const said = await ask<T>(channel, ...handed);
  if (!said.ok) throw new Error(said.reason);
  return said.value;
}

beforeAll(async () => {
  github = await madeUpGitHub();
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-asked-")));
  const made = madeUpComputer(root);
  places = made.places;
  engine.claude = readFileSync(path.join(made.bin, "plugins.json"), "utf8");
  engine.home = path.join(root, "home");
  mkdirSync(path.join(engine.home, "brains", "Toolbox"), { recursive: true });
  Object.assign(process.env, github.settings, { MYUX_PLACES: places });
  await start();
  for (const name of ["aster", "beet", "cress"]) {
    github.put(`someone/${name}`, plugin(name, "One.\n"));
    await right<LookedAt>(CHANNEL.skillsLookAt, link(name));
    await right(CHANNEL.skillsTake, ["skills/dig"]);
  }
});
afterAll(async () => {
  for (const end of engine.ends) end();
  process.env = before;
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const plugin = (name: string, words: string) => ({
  ".claude-plugin/plugin.json": JSON.stringify({ name, version: "1.0.0" }),
  "skills/dig/SKILL.md": skillText("dig", "Digs.", words),
});
const link = (name: string) => ({ link: `https://github.com/someone/${name}` });
/** Those held in which something is new, by name. */
const newIn = async () =>
  (await right<Toolbox>(CHANNEL.skillsLook)).sets.filter((s) => s.held?.news).map((s) => s.name);

test("what is new is found in each that is held, though the repository of one is gone; and not fetched again at the next start", async () => {
  github.goOn("someone/cress", { "skills/dig/SKILL.md": skillText("dig", "Digs.", "Two.\n") });
  // beet went on, and nothing that was taken of it
  github.goOn("someone/beet", { "README.md": "Beet.\n" });
  renameSync(path.join(github.root, "someone/aster.git"), path.join(github.root, "aster.git"));
  engine.fetched = [];
  expect(await ask(CHANNEL.skillsNews, true)).toEqual({ ok: false, reason: "not-found" });
  expect(await newIn()).toEqual(["Cress"]);
  expect(engine.fetched.sort()).toEqual(["beet", "cress"]);

  await start();
  engine.fetched = [];
  await ask(CHANNEL.skillsNews, true);
  expect(await newIn()).toEqual(["Cress"]);
  // that beet has nothing new was known already
  expect(engine.fetched).toEqual(["cress"]);
  const file = "skills/dig/SKILL.md";
  expect(await right(CHANNEL.skillsRead, "borrowed/beet", file)).toMatchObject({ cut: 0 });
});

test("Claude's own program is started anew once something of its own changed, and for nothing else", async () => {
  const now = Date.now.bind(Date);
  let later = 0;
  const clock = vi.spyOn(Date, "now").mockImplementation(() => now() + later);
  const look = async () => {
    // long after the last look
    later += 60_000;
    return right<Toolbox>(CHANNEL.skillsLook);
  };
  try {
    await right(CHANNEL.skillsLook, true);
    engine.started = 0;
    await look();
    await look();
    expect(await ask(CHANNEL.skillsStay, "beet")).toEqual({ ok: true, value: null });
    expect(engine.started).toBe(0);
    // the app wrote its note again with the same in it: only how old it is has changed
    const note = path.join(places, "apps/Claude/plugin-list/a/b/plugins.json");
    utimesSync(note, new Date("2027-03-24T10:00:00Z"), new Date("2027-03-24T10:00:00Z"));
    expect((await look()).noted).toBe(Date.parse("2027-03-24T10:00:00Z"));
    expect(engine.started).toBe(0);
    writeFileSync(path.join(places, ".claude", "settings.json"), "{}\n");
    await look();
    await look();
    expect(engine.started).toBe(1);
    // the mark that is asked for in between says it as well
    writeFileSync(path.join(places, ".claude", "settings.json"), '{ "a": 1 }\n');
    await engine.answers.get(CHANNEL.skillsMark)?.({
      sender: { mainFrame: page },
      senderFrame: page,
    });
    await right<Toolbox>(CHANNEL.skillsLook);
    expect(engine.started).toBe(2);
  } finally {
    clock.mockRestore();
  }
});

test("a link that nobody can read leaves the toolbox as it is", async () => {
  const wanted = path.join(engine.home, "brains", "Toolbox", "WANTED.md");
  writeFileSync(wanted, "- https://github.com/a/b/tree/main/100%-dry\n");
  expect((await right<Toolbox>(CHANNEL.skillsLook)).wanted).toHaveLength(1);
  expect(await right(CHANNEL.skillsWaits)).toMatchObject({ wanted: 1 });
  rmSync(wanted);
});

test("where something else has its name in Claude's place, that is told before it is taken", async () => {
  github.put("someone/dill", plugin("dill", "One.\n"));
  const looked = () => right<LookedAt>(CHANNEL.skillsLookAt, link("dill"));
  expect((await looked()).isBlocked).toBe(false);
  const there = path.join(places, ".claude", "skills", "dill");
  mkdirSync(there, { recursive: true });
  expect((await looked()).isBlocked).toBe(true);
  // one that is held and on is its own shortcut
  expect((await right<LookedAt>(CHANNEL.skillsLookAt, link("beet"))).isBlocked).toBe(false);
});
