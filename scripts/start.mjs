// THE STARTER: `npm run dev`. It starts MY.UX with its tools and stays behind it in the terminal —
// so that MY.UX can bring itself up to date: a program cannot change the ground it stands on. Asked
// for by "Update now", MY.UX closes with a number of its own; the starter then puts the version it
// fetched in place, renews the tools where they changed, and starts it again.
//
// Nothing is lost on the way. The version before is noted first, and let go of only when the new one
// has shown its window: one that cannot be built, does not start, or was cut off in the middle makes
// way for it again. That note goes last on the way back, too: wherever this is cut off, the next start
// finds it, and goes back before it opens anything. What was changed by hand in this folder is never
// written over.
//
// It uses nothing but Node and git: its own tools may be the ones that are renewed.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
/** MY.UX closed, and wants the version it fetched (`src/main/itself/updating.ts`). */
const WANTS = 75;
/** The version fetched, and the one before while the new one has not proved itself. */
const NEXT = "refs/myux/next";
const BEFORE = "refs/myux/before";
const TOOLS = path.join(root, "node_modules");
const TOOLS_BEFORE = path.join(root, "node_modules.before");
const LOCK = "package-lock.json";
const VITE = path.join("node_modules", "electron-vite", "bin", "electron-vite.js");

/**
 * Says, while MY.UX is brought up to date here, that it is: there is no window then, and whoever starts
 * it again meanwhile would undo the work. Written anew every other moment, so that one left behind by a
 * cut means nothing soon after.
 */
const BUSY = path.join(
  tmpdir(),
  `my-ux-busy-${createHash("sha256").update(root).digest("hex").slice(0, 16)}`,
);
const BEAT_MS = 2000;
const STALE_MS = 30_000;

const say = (words) => console.log(`\n${words}`);
const read = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const version = () => read("package.json").version;

/** Ctrl+C reaches MY.UX and this alike: MY.UX ends, and this after it. */
let interrupted = false;
process.on("SIGINT", () => {
  interrupted = true;
});

/** Runs a program to its end: its number, and what it said last. */
const run = (program, args, options = {}) =>
  new Promise((done) => {
    let said = "";
    const running = spawn(program, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    });
    for (const stream of [running.stdout, running.stderr])
      stream?.setEncoding("utf8").on("data", (words) => {
        said = (said + words).slice(-64_000);
      });
    running.on("error", (error) => done({ code: 1, said: String(error) }));
    running.on("close", (code) => done({ code: code ?? 1, said: said.trim() }));
  });
const node = (args, options) => run(process.execPath, args, options);
const git = (...args) => run("git", ["-c", "core.hooksPath=/dev/null", ...args]);
const has = async (ref) => (await git("rev-parse", "--verify", "--quiet", ref)).code === 0;

/** The tools as they are asked for; MY.UX's own version stands in the same file, and is no tool. */
function toolsAsked() {
  const lock = read(LOCK);
  delete lock.version;
  if (lock.packages?.[""]) delete lock.packages[""].version;
  return JSON.stringify(lock);
}

/** npm, as this was started with it: by its own file, for Windows starts no program without one. */
function npm(...args) {
  const own = process.env.npm_execpath;
  return own && /\.[cm]?js$/.test(own)
    ? node([own, ...args])
    : run("npm", args, { shell: process.platform === "win32" });
}

let beat;
function busy() {
  if (beat) return;
  const sign = () => {
    try {
      writeFileSync(BUSY, String(process.pid));
    } catch {
      // no room for it: a second start is not warned, and nothing else is different
    }
  };
  sign();
  beat = setInterval(sign, BEAT_MS);
}
function free() {
  if (!beat) return;
  clearInterval(beat);
  beat = undefined;
  rmSync(BUSY, { force: true });
}
process.on("exit", free);
/** Whether another start is at it in this very folder. */
function isBusyElsewhere() {
  try {
    if (Date.now() - statSync(BUSY).mtimeMs > STALE_MS) return false;
    process.kill(Number(readFileSync(BUSY, "utf8")), 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/** Takes a folder of tools away, whole, or says that it cannot. */
const clear = (folder) =>
  rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });

/** Moves a folder; on Windows one may be held for a moment by what has just ended. */
async function move(from, to) {
  for (let wait = 50; ; wait *= 2)
    try {
      renameSync(from, to);
      return;
    } catch (error) {
      if (wait > 4000) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
}

/** The tools fetched anew, the old ones kept beside them; whether they came. */
async function renewTools() {
  say("Its tools changed. They're being downloaded now, which can take a few minutes.");
  if (existsSync(TOOLS)) await move(TOOLS, TOOLS_BEFORE);
  for (const step of [
    () => npm("ci", "--no-audit", "--no-fund"),
    () => node([path.join("node_modules", "electron", "install.js")]),
  ]) {
    const { code, said } = await step();
    if (code === 0) continue;
    console.error(said.slice(-2000));
    return false;
  }
  return true;
}

/** The files that stand changed here, as git tells them; not those it does not know. */
const changedHere = async () =>
  (await git("status", "--porcelain", "--untracked-files=no")).said.split("\n").filter(Boolean);

/** Cut off while git put the new files in place, some of them are here already: they go again. */
async function clearHalf() {
  const lock = path.resolve(root, (await git("rev-parse", "--git-path", "index.lock")).said);
  // git's own, left by the cut: with it git does nothing here any more
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 10_000) rmSync(lock);
  if ((await changedHere()).length) {
    // the new version's, or the person's own by now: kept by git, whichever they are
    if ((await git("stash", "push", "--quiet", "-m", "Set aside by MY.UX")).code !== 0)
      return false;
    say(
      "The changed files in MY.UX's folder are set aside. You can find them with `git stash list`.",
    );
  }
  const added = (await git("diff", "--name-only", "--diff-filter=A", "-z", BEFORE, NEXT)).said;
  for (const file of added.split("\0").filter(Boolean)) {
    if (!existsSync(path.join(root, file))) continue;
    const [here, theirs] = [
      await git("hash-object", "--", file),
      await git("rev-parse", `${NEXT}:${file}`),
    ];
    const isTracked = (await git("ls-files", "--error-unmatch", "--", file)).code === 0;
    if (!isTracked && here.said === theirs.said) rmSync(path.join(root, file));
  }
  return true;
}

/** The version before and its tools, where they were, if one is on trial. What says so goes last. */
async function back() {
  if (!(await has(BEFORE))) return;
  if (existsSync(TOOLS_BEFORE)) {
    await clear(TOOLS);
    await move(TOOLS_BEFORE, TOOLS);
  }
  // what does not go back now is not forgotten: the note stays, and the next start tries it again
  if (!(await clearHalf())) throw new Error("The changed files could not be set aside.");
  const { code, said } = await git("reset", "--quiet", "--hard", BEFORE);
  if (code !== 0) throw new Error(said);
  await git("update-ref", "-d", BEFORE);
}

/** Whether the way back was found. Where a file is held by another program it is not, and the next start looks for it again. */
async function wentBack() {
  try {
    await back();
    return true;
  } catch (error) {
    console.error(error);
    say("Another program is using files in this folder. Close it and start MY.UX again.");
    return false;
  }
}

/** The version that was fetched, by its number. */
async function versionFetched() {
  const next = await git("show", `${NEXT}:package.json`);
  return next.code === 0 ? JSON.parse(next.said).version : version();
}

/** Puts the version fetched in place; why not, where it did not come to that. */
async function update() {
  const changed = await changedHere();
  // npm itself may write into its list; nobody's work is in that
  if (changed.length === 1 && changed[0].endsWith(` ${LOCK}`)) await git("checkout", "--", LOCK);
  else if (changed.length) return "changed";
  // tools of an earlier update, not all of them gone: never to be taken for this version's own
  await clear(TOOLS_BEFORE);
  const before = toolsAsked();
  if ((await git("update-ref", BEFORE, "HEAD")).code !== 0) return "changed";
  if ((await git("merge", "--quiet", "--ff-only", "--no-overwrite-ignore", NEXT)).code !== 0) {
    // refused, nothing has moved; broken off halfway, the way back is still needed
    if (!(await changedHere()).length) await git("update-ref", "-d", BEFORE);
    // it could go on from here, but for a file somebody put where one of the new ones belongs
    const mayGoOn = (await git("merge-base", "--is-ancestor", "HEAD", NEXT)).code === 0;
    return mayGoOn ? "changed" : "apart";
  }
  say(`MY.UX ${version()} is being installed.`);
  if (toolsAsked() !== before && !(await renewTools())) return "tools";
  const { code, said } = await node([VITE, "build"]);
  if (code === 0) return null;
  console.error(said.slice(-2000));
  return "broken";
}

/** MY.UX, until it closes: its number, and whether its window came up. `told` is what became of the update, for it to say. */
async function start(told) {
  const place = mkdtempSync(path.join(tmpdir(), "my-ux-up-"));
  const up = path.join(place, "up");
  let isUp = false;
  /** The new version has shown itself: the one before is let go of, and its tools. */
  async function letGo() {
    if (!(await has(BEFORE))) return;
    await git("update-ref", "-d", BEFORE);
    free();
    await clear(TOOLS_BEFORE).catch(() => undefined);
  }
  let going;
  const look = () => {
    if (isUp || !existsSync(up)) return;
    isUp = true;
    going = letGo();
  };
  const watch = setInterval(look, 300);
  const { code } = await node([VITE, "dev", "--watch", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: {
      ...process.env,
      MYUX_STARTER: "1",
      MYUX_UP: up,
      MYUX_TOLD: told ? JSON.stringify(told) : "",
    },
  });
  clearInterval(watch);
  // closed a moment after its window came up: a way back left standing would be taken at the next start
  look();
  await going;
  rmSync(place, { recursive: true, force: true });
  return { code, isUp };
}

if (isBusyElsewhere()) {
  say("MY.UX is being updated in another window. It opens by itself when that's done.");
  process.exit(0);
}

let told = null;
// put in place, and its window never seen: cut off on the way, or ended by the person before that
if (await has(BEFORE)) {
  busy();
  told = { failed: "start", wanted: await versionFetched() };
  if (!(await wentBack())) process.exit(1);
  say(`MY.UX ${told.wanted} wasn't installed. ${version()} opens again.`);
}
for (;;) {
  const onTrial = await has(BEFORE);
  if (!onTrial) free();
  const now = version();
  const { code, isUp } = await start(told);
  told = null;
  if (interrupted) process.exit(code);
  if (onTrial && !isUp) {
    if (!(await wentBack())) process.exit(1);
    say(`MY.UX ${now} didn't start. ${version()} opens again.`);
    told = { failed: "start", wanted: now };
    continue;
  }
  if (code !== WANTS) process.exit(code);
  busy();
  const why = await update().catch((error) => {
    console.error(error);
    return "tools";
  });
  if (interrupted) process.exit(1);
  if (!why) {
    told = { from: now };
    continue;
  }
  told = { failed: why, wanted: await versionFetched() };
  if (!(await wentBack())) process.exit(1);
  say(`The new version wasn't installed. MY.UX ${version()} opens again.`);
}
