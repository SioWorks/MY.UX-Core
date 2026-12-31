import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

// THE STARTER, on a scratch copy of MY.UX whose tools are stand-ins: it starts, brings the version
// fetched when it is asked to, and whatever goes wrong on the way, the version before opens again.

/** How a version behaves: whether it can be built, whether its window comes up, and whether it is closed at once then. */
type Behaviour = {
  builds?: boolean;
  up?: boolean;
  tools?: string;
  stays?: boolean;
  quick?: boolean;
  /** Another program takes hold of the repository while it is built. */
  locks?: boolean;
};

let root: string;
let copy: string;
const settings = { GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "" };
const git = (cwd: string, ...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(
    "git",
    ["-c", "user.name=Someone", "-c", "user.email=someone@example.com", ...args],
    { cwd, encoding: "utf8", env: { ...process.env, ...settings } },
  );
  if (status !== 0) throw new Error(`git ${args.join(" ")}: ${stderr}`);
  return stdout.trim();
};
const inCopy = (...names: string[]) => path.join(copy, ...names);

/** The stand-in for electron-vite: builds as the version says; opened, it notes how it was started, comes up or not, and closes with the next number. */
const VITE = `
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const { builds = true, up = true, stays = false, quick = false, locks = false } = JSON.parse(readFileSync("behaviour.json", "utf8"));
if (process.argv[2] === "build" && locks) writeFileSync(".git/index.lock", "");
if (process.argv[2] === "build") process.exit(builds ? 0 : 1);
const tools = existsSync("node_modules/which")
  ? readFileSync("node_modules/which", "utf8")
  : JSON.parse(readFileSync("node_modules/electron/package.json", "utf8")).version;
const told = JSON.parse(process.env.MYUX_TOLD || "null");
appendFileSync("../starts", JSON.stringify({ version, tools, told, starter: process.env.MYUX_STARTER }) + "\\n");
if (up) writeFileSync(process.env.MYUX_UP, "");
const [next, ...rest] = readFileSync("../closes", "utf8").split(",");
writeFileSync("../closes", rest.join(","));
setTimeout(() => process.exit(Number(next || 0)), stays ? 60_000 : quick ? 0 : up ? 700 : 50);
`;
/** The stand-in for npm: puts the tools there that the list asks for, or fails halfway. */
const NPM = `
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
rmSync("node_modules", { recursive: true, force: true });
mkdirSync("node_modules");
if (existsSync("../no-net")) process.exit(1);
if (existsSync("../slow")) await new Promise((on) => setTimeout(on, 4000));
cpSync("../tools", "node_modules", { recursive: true });
writeFileSync("node_modules/which", JSON.parse(readFileSync("package-lock.json", "utf8")).tools);
`;

/** One version, committed: its card, its tools, how it behaves. */
function commit(version: string, { tools = "one", ...behaviour }: Behaviour = {}): string {
  writeFileSync(inCopy("package.json"), JSON.stringify({ name: "my-ux", version, type: "module" }));
  writeFileSync(
    inCopy("package-lock.json"),
    `${JSON.stringify({ version, tools, packages: { "": { version } } }, null, 2)}\n`,
  );
  writeFileSync(inCopy("behaviour.json"), JSON.stringify(behaviour));
  git(copy, "add", "-A");
  git(copy, "commit", "--quiet", "-m", version);
  return git(copy, "rev-parse", "HEAD");
}

beforeEach(() => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-start-")));
  settings.GIT_CONFIG_GLOBAL = path.join(root, "gitconfig");
  writeFileSync(settings.GIT_CONFIG_GLOBAL, "[core]\n\tautocrlf = false\n");
  copy = path.join(root, "MY.UX here");
  mkdirSync(inCopy("scripts"), { recursive: true });
  copyFileSync("scripts/start.mjs", inCopy("scripts", "start.mjs"));
  writeFileSync(inCopy(".gitignore"), "node_modules/\nnode_modules.before/\n");
  const tools = path.join(root, "tools");
  mkdirSync(path.join(tools, "electron-vite", "bin"), { recursive: true });
  mkdirSync(path.join(tools, "electron"));
  writeFileSync(path.join(tools, "electron-vite", "bin", "electron-vite.js"), VITE);
  writeFileSync(path.join(tools, "package.json"), '{ "type": "module" }');
  writeFileSync(path.join(tools, "electron", "install.js"), "");
  writeFileSync(path.join(root, "npm.mjs"), NPM);
  git(copy, "init", "--quiet", "-b", "main");
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

/** The first version here, and the next one fetched beside it, as MY.UX leaves it. */
function twoVersions(next: Behaviour): { first: string; second: string } {
  const first = commit("0.3.0");
  const second = commit("0.3.1", next);
  git(copy, "update-ref", "refs/myux/next", second);
  git(copy, "reset", "--quiet", "--hard", first);
  spawnSync(process.execPath, [path.join(root, "npm.mjs")], { cwd: copy });
  return { first, second };
}

/** These surroundings with these laid over them. On Windows a name counts once, however it is written, and the tests' own tool hands each on in capitals too. */
function around(over: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const laid = new Set(Object.keys(over).map((name) => name.toUpperCase()));
  const kept = Object.entries(process.env).filter(([name]) => !laid.has(name.toUpperCase()));
  return Object.fromEntries([
    ...kept,
    ...Object.entries(over).filter(([, to]) => to !== undefined),
  ]);
}

/** Starts it, MY.UX closing with these numbers one after another; every start as it was, and how it ended. */
async function start(closes: number[], withNpm = false) {
  writeFileSync(path.join(root, "closes"), closes.join(","));
  rmSync(path.join(root, "starts"), { force: true });
  const running = withNpm
    ? // as a person does it: npm says where it is, and Windows starts it by its shell alone
      spawn("npm run dev", {
        cwd: copy,
        env: around({ ...settings, npm_execpath: undefined }),
        stdio: ["ignore", "pipe", "inherit"],
        shell: true,
      })
    : spawn(process.execPath, [inCopy("scripts", "start.mjs")], {
        // from another folder, as a terminal may stand anywhere
        cwd: root,
        env: around({ ...settings, npm_execpath: path.join(root, "npm.mjs") }),
        stdio: ["ignore", "pipe", "inherit"],
      });
  let said = "";
  running.stdout.setEncoding("utf8").on("data", (words) => {
    said += words;
  });
  const code = await new Promise((done) => running.on("close", done));
  const starts = readFileSync(path.join(root, "starts"), "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  return { code, said, starts };
}
const head = () => git(copy, "rev-parse", "HEAD");
const isClean = () => {
  expect(git(copy, "for-each-ref", "refs/myux/before")).toBe("");
  expect(existsSync(inCopy("node_modules.before"))).toBe(false);
  expect(git(copy, "status", "--porcelain")).toBe("");
};
const one = { version: "0.3.0", tools: "one", told: null, starter: "1" };

// every start is a program of its own, and git many times: slow where programs start slowly
describe("the starter", { timeout: 60_000 }, () => {
  test("starts MY.UX, and ends with it", async () => {
    twoVersions({});
    expect(await start([0])).toMatchObject({ code: 0, starts: [one] });
    expect(await start([3])).toMatchObject({ code: 3, starts: [one] });
    isClean();
  });

  test("brings the version fetched when MY.UX closes for it, and starts it", async () => {
    const { second } = twoVersions({});
    const { code, starts, said } = await start([75, 0]);
    expect(code).toBe(0);
    expect(starts).toEqual([one, { ...one, version: "0.3.1", told: { from: "0.3.0" } }]);
    expect(said).toContain("MY.UX 0.3.1 is being installed.");
    expect(head()).toBe(second);
    isClean();
  });

  test("closed the moment its window is up, the new version stays", async () => {
    const { second } = twoVersions({ tools: "two", quick: true });
    expect((await start([75, 0])).code).toBe(0);
    isClean();
    const { starts, said } = await start([0]);
    expect(starts).toEqual([{ ...one, version: "0.3.1", tools: "two" }]);
    expect(said).not.toContain("wasn't installed");
    expect(head()).toBe(second);
  });

  test("renews the tools where they changed, and only there", async () => {
    twoVersions({ tools: "two" });
    writeFileSync(inCopy("node_modules", "mine"), "a sign that these are the old ones");
    const { starts } = await start([75, 0]);
    expect(starts[1]).toMatchObject({ version: "0.3.1", tools: "two" });
    expect(existsSync(inCopy("node_modules", "mine"))).toBe(false);
    isClean();
  });

  test("with npm itself, as a person starts it: the new tools are fetched by it", async () => {
    // one tool each, from a folder beside the copy: nothing is asked of the internet
    const toolsOf = (which: string) => {
      const from = path.join(root, which);
      cpSync(path.join(root, "tools"), from, { recursive: true });
      for (const name of ["electron", "electron-vite"])
        writeFileSync(
          path.join(from, name, "package.json"),
          JSON.stringify({ name, version: which, type: "module" }),
        );
    };
    const npm = (...args: string[]) => {
      const { status, stderr } = spawnSync(`npm ${args.join(" ")}`, {
        cwd: copy,
        env: around({ ...settings, npm_execpath: undefined }),
        encoding: "utf8",
        shell: true,
      });
      if (status !== 0) throw new Error(stderr);
    };
    const release = (version: string, which: string) => {
      toolsOf(which);
      writeFileSync(
        inCopy("package.json"),
        JSON.stringify({
          name: "my-ux",
          version,
          type: "module",
          scripts: { dev: "node scripts/start.mjs" },
          devDependencies: Object.fromEntries(
            ["electron", "electron-vite"].map((name) => [name, `file:../${which}/${name}`]),
          ),
        }),
      );
      writeFileSync(inCopy("behaviour.json"), "{}");
      npm("install", "--package-lock-only", "--offline", "--no-audit", "--no-fund");
      git(copy, "add", "-A");
      git(copy, "commit", "--quiet", "-m", version);
      return git(copy, "rev-parse", "HEAD");
    };
    const first = release("0.3.0", "1.0.0");
    const second = release("0.3.1", "2.0.0");
    git(copy, "update-ref", "refs/myux/next", second);
    git(copy, "reset", "--quiet", "--hard", first);
    npm("ci", "--offline", "--no-audit", "--no-fund");
    const { code, starts } = await start([75, 0], true);
    expect(code).toBe(0);
    expect(starts).toEqual([
      { ...one, tools: "1.0.0" },
      { ...one, version: "0.3.1", tools: "2.0.0", told: { from: "0.3.0" } },
    ]);
    expect(head()).toBe(second);
    isClean();
  });

  test("the tools do not come: the version before opens, with its own", async () => {
    const { first } = twoVersions({ tools: "two" });
    writeFileSync(path.join(root, "no-net"), "");
    const { starts } = await start([75, 0]);
    expect(starts).toEqual([one, { ...one, told: { failed: "tools", wanted: "0.3.1" } }]);
    expect(head()).toBe(first);
    isClean();
  });

  test("a version that cannot be built makes way for the one before", async () => {
    const { first } = twoVersions({ builds: false, tools: "two" });
    const broken = await start([75, 0]);
    expect(broken.starts).toEqual([one, { ...one, told: { failed: "broken", wanted: "0.3.1" } }]);
    expect(head()).toBe(first);
    isClean();
  });

  test("and so does one that never shows its window, its tools with it", async () => {
    const { first } = twoVersions({ up: false, tools: "two" });
    const { starts, said } = await start([75, 1, 0]);
    expect(starts).toEqual([
      one,
      { ...one, version: "0.3.1", tools: "two", told: { from: "0.3.0" } },
      { ...one, told: { failed: "start", wanted: "0.3.1" } },
    ]);
    expect(said).toContain("MY.UX 0.3.1 didn't start. 0.3.0 opens again.");
    expect(head()).toBe(first);
    isClean();
  });

  test("what does not go back at once is not forgotten: the next start finds the way back all the same", async () => {
    const { first } = twoVersions({ builds: false, locks: true });
    // another git at work in the folder just then
    const cut = await start([75, 0]);
    expect(cut.code).toBe(1);
    expect(cut.starts).toEqual([one]);
    expect(git(copy, "for-each-ref", "refs/myux/before")).not.toBe("");
    rmSync(inCopy(".git", "index.lock"));
    const { starts, code } = await start([0]);
    expect(code).toBe(0);
    expect(starts).toEqual([{ ...one, told: { failed: "start", wanted: "0.3.1" } }]);
    expect(head()).toBe(first);
    isClean();
  });

  test("cut off in the middle, the next start finds the way back", async () => {
    const { first, second } = twoVersions({ tools: "two" });
    // the new files are there, the old tools stand aside, the new ones never came
    git(copy, "update-ref", "refs/myux/before", first);
    git(copy, "reset", "--quiet", "--hard", second);
    renameSync(inCopy("node_modules"), inCopy("node_modules.before"));
    mkdirSync(inCopy("node_modules"));
    const { code, starts } = await start([0]);
    expect(code).toBe(0);
    expect(starts).toEqual([{ ...one, told: { failed: "start", wanted: "0.3.1" } }]);
    expect(head()).toBe(first);
    isClean();
  });

  test("cut off on the way back, the next start goes on with it", async () => {
    const { first, second } = twoVersions({ tools: "two" });
    // the old tools are back already, the old files not yet
    git(copy, "update-ref", "refs/myux/before", first);
    git(copy, "reset", "--quiet", "--hard", second);
    expect((await start([0])).starts).toEqual([
      { ...one, told: { failed: "start", wanted: "0.3.1" } },
    ]);
    expect(head()).toBe(first);
    isClean();
  });

  test("cut off while git put the files in place: half of them there, they go again", async () => {
    const first = commit("0.3.0");
    writeFileSync(inCopy("new.mjs"), "// new\n");
    const second = commit("0.3.1");
    git(copy, "update-ref", "refs/myux/next", second);
    git(copy, "reset", "--quiet", "--hard", first);
    spawnSync(process.execPath, [path.join(root, "npm.mjs")], { cwd: copy });
    git(copy, "update-ref", "refs/myux/before", first);
    writeFileSync(inCopy("package.json"), git(copy, "show", `${second}:package.json`));
    writeFileSync(inCopy("new.mjs"), "// new\n");
    writeFileSync(inCopy("own.md"), "Mine\n");
    const { starts } = await start([0]);
    expect(starts).toEqual([{ ...one, told: { failed: "start", wanted: "0.3.1" } }]);
    expect(existsSync(inCopy("new.mjs"))).toBe(false);
    expect(readFileSync(inCopy("own.md"), "utf8")).toBe("Mine\n");
    rmSync(inCopy("own.md"));
    isClean();
    // and the way is free for it again
    expect((await start([75, 0])).starts[1]).toMatchObject({ version: "0.3.1" });
    expect(head()).toBe(second);
  });

  test("tools an earlier update left behind are never taken for good ones", async () => {
    const { first } = twoVersions({ up: false });
    mkdirSync(inCopy("node_modules.before"));
    writeFileSync(inCopy("node_modules.before", "which"), "half of them");
    const { starts } = await start([75, 1, 0]);
    expect(starts.at(-1)).toEqual({ ...one, told: { failed: "start", wanted: "0.3.1" } });
    expect(head()).toBe(first);
    isClean();
  });

  // a folder nobody may write in stands for one another program holds; Windows knows no such mark
  test.skipIf(process.platform === "win32")(
    "tools that cannot be moved are no end: said, and the version before opens",
    async () => {
      const { first } = twoVersions({ tools: "two" });
      const held = inCopy("node_modules.before", "held");
      mkdirSync(held, { recursive: true });
      writeFileSync(path.join(held, "one"), "");
      chmodSync(held, 0o500);
      const { code, starts } = await start([75, 0]);
      chmodSync(held, 0o700);
      expect(code).toBe(0);
      expect(starts).toEqual([one, { ...one, told: { failed: "tools", wanted: "0.3.1" } }]);
      expect(head()).toBe(first);
    },
  );

  test("started a second time while it brings itself up to date, the second gives way", async () => {
    const { second } = twoVersions({ tools: "two" });
    writeFileSync(path.join(root, "slow"), "");
    const first = start([75, 0]);
    while (!existsSync(inCopy("node_modules.before")))
      await new Promise((on) => setTimeout(on, 50));
    const other = spawnSync(process.execPath, [inCopy("scripts", "start.mjs")], {
      env: around({ ...settings, npm_execpath: path.join(root, "npm.mjs") }),
      encoding: "utf8",
    });
    expect(other.status).toBe(0);
    expect(other.stdout).toContain("in another window");
    const { starts } = await first;
    expect(starts).toEqual([
      one,
      { ...one, version: "0.3.1", tools: "two", told: { from: "0.3.0" } },
    ]);
    expect(head()).toBe(second);
    isClean();
  });

  // Windows hands Ctrl+C on in a way of its own, which no program can play
  test.skipIf(process.platform === "win32")(
    "ended by Ctrl+C it ends with MY.UX; a new version that hangs is ended that way, and the one before opens next",
    async () => {
      const { first, second } = twoVersions({ up: false, stays: true });
      writeFileSync(path.join(root, "closes"), "75");
      const running = spawn(process.execPath, [inCopy("scripts", "start.mjs")], {
        cwd: copy,
        env: around(settings),
        stdio: "ignore",
        // a group of its own, as a terminal gives it: Ctrl+C reaches all in it
        detached: true,
      });
      const ended = new Promise((done) => running.on("close", done));
      const starts = path.join(root, "starts");
      const started = () => (existsSync(starts) ? readFileSync(starts, "utf8").split("\n") : []);
      while (started().length < 3) await new Promise((on) => setTimeout(on, 50));
      expect(head()).toBe(second);
      process.kill(-(running.pid ?? 0), "SIGINT");
      await ended;
      expect(started()).toHaveLength(3);
      const next = await start([0]);
      expect(next.starts).toEqual([{ ...one, told: { failed: "start", wanted: "0.3.1" } }]);
      expect(head()).toBe(first);
      isClean();
    },
  );

  test("what was changed by hand is never written over; npm's own change to its list is none", async () => {
    const { first, second } = twoVersions({});
    writeFileSync(inCopy("behaviour.json"), '{ "mine": true }');
    const { starts } = await start([75, 0]);
    expect(starts[1]).toEqual({ ...one, told: { failed: "changed", wanted: "0.3.1" } });
    expect(head()).toBe(first);
    expect(readFileSync(inCopy("behaviour.json"), "utf8")).toBe('{ "mine": true }');

    git(copy, "checkout", "--", ".");
    writeFileSync(inCopy("package-lock.json"), `${readFileSync(inCopy("package-lock.json"))}\n`);
    expect((await start([75, 0])).starts[1]).toMatchObject({ version: "0.3.1" });
    expect(head()).toBe(second);
    isClean();
  });

  test("a file of one's own where a new one belongs stays, and is said", async () => {
    const first = commit("0.3.0");
    writeFileSync(inCopy("new.mjs"), "// new\n");
    git(copy, "update-ref", "refs/myux/next", commit("0.3.1"));
    git(copy, "reset", "--quiet", "--hard", first);
    spawnSync(process.execPath, [path.join(root, "npm.mjs")], { cwd: copy });
    writeFileSync(inCopy("new.mjs"), "// mine\n");
    const { starts } = await start([75, 0]);
    expect(starts[1]).toEqual({ ...one, told: { failed: "changed", wanted: "0.3.1" } });
    expect(readFileSync(inCopy("new.mjs"), "utf8")).toBe("// mine\n");
    expect(head()).toBe(first);
  });

  test("a copy that went its own way is left as it is", async () => {
    twoVersions({});
    writeFileSync(inCopy("own.md"), "Mine\n");
    git(copy, "add", "-A");
    git(copy, "commit", "--quiet", "-m", "mine");
    const mine = head();
    const { starts } = await start([75, 0]);
    expect(starts[1]).toEqual({ ...one, told: { failed: "apart", wanted: "0.3.1" } });
    expect(head()).toBe(mine);
  });
});
