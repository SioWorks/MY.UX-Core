// WORK BESIDE THE RUNNING COPY, NOT IN IT. `npm run dev` runs from this folder: every change to
// the engine's code starts that MY.UX again, and its window comes to the front. So a change is
// built and checked in a copy beside it, and brought over once, when it is finished.
//
//   node scripts/beside.mjs <folder>           makes the copy: everything as it stands here, not committed too
//   node scripts/beside.mjs <folder> --bring   brings what changed there since; here it is not committed
//
// The copy is a git worktree; `git worktree remove --force <folder>` takes it away again.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const here = process.cwd();
const [name, bring] = process.argv.slice(2);

function git(at, args, { input, index } = {}) {
  const { status, stdout, stderr } = spawnSync("git", args, {
    cwd: at,
    input,
    env: index ? { ...process.env, GIT_INDEX_FILE: index } : process.env,
    maxBuffer: 256 * 1024 * 1024,
  });
  if (status !== 0) throw new Error(`git ${args[0]}: ${stderr}`);
  return stdout;
}
const word = (...asked) =>
  git(...asked)
    .toString()
    .trim();

/** Everything as it stands in a folder, as a commit no branch knows of; the folder and what is staged in it are not touched. */
function asItStands(at) {
  const scratch = mkdtempSync(path.join(tmpdir(), "my-ux-beside-"));
  const index = path.join(scratch, "index");
  try {
    git(at, ["read-tree", "HEAD"], { index });
    git(at, ["add", "-A"], { index });
    // the copy's way to the tools is a link, which `.gitignore` does not know for a folder
    git(at, ["rm", "-r", "-q", "--cached", "--ignore-unmatch", "node_modules"], { index });
    const tree = word(at, ["write-tree"], { index });
    const nobody = ["-c", "user.name=beside", "-c", "user.email=beside@localhost"];
    return word(at, [...nobody, "commit-tree", tree, "-p", "HEAD", "-m", "As it stood"]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** What was the same in both when it was last made or brought: a mark of the copy's own. */
const SAME = "refs/worktree/same";

try {
  if (!name || (bring && bring !== "--bring"))
    throw new Error("node scripts/beside.mjs <folder> [--bring]");
  const beside = path.resolve(here, name);
  if (!bring) {
    if (existsSync(beside)) throw new Error(`${beside} is there already`);
    const now = asItStands(here);
    git(here, ["worktree", "add", "-q", "--detach", beside, now]);
    git(beside, ["update-ref", SAME, now]);
    if (existsSync(path.join(here, "node_modules")))
      symlinkSync(path.join(here, "node_modules"), path.join(beside, "node_modules"), "junction");
    console.log(`A copy of everything as it stands: ${beside}`);
  } else {
    const now = asItStands(beside);
    const files = word(beside, ["diff", "--stat", SAME, now]);
    const change = git(beside, ["diff", "--binary", SAME, now]);
    // whole or not at all: where this folder changed in the same place meanwhile, git refuses all of it
    if (change.length) git(here, ["apply", "--whitespace=nowarn"], { input: change });
    git(beside, ["update-ref", SAME, now]);
    console.log(change.length ? `Brought over.\n${files}` : "Nothing changed there.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
