import { existsSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  broughtSince,
  type Here,
  type Hindered,
  isNewer,
  type Newest,
  type NotAsked,
  toldIn,
} from "../../shared/update";
import { askGit } from "../programs/git";

// A NEWER MY.UX: asked for only when the person presses. GitHub is asked for the released state of
// MY.UX-Core, which is fetched beside the one that is here and changes nothing of it; its version and
// what it brings are read from there. "Update now" closes MY.UX with a number of its own, and the
// starter in the terminal (`scripts/start.mjs`) puts exactly that state in place.

/** Where MY.UX is released. */
export const CORE = "https://github.com/SioWorks/MY.UX-Core";
/** What `scripts/start.mjs` takes for "bring the version fetched". */
export const WANTS_UPDATE = 75;
/** The version fetched, as git keeps it here. */
const NEXT = "refs/myux/next";
const LOCK = "package-lock.json";

type Around = {
  /** The folder MY.UX runs from. */
  folder: string;
  version: string;
  workshop: boolean;
  git: () => Promise<string | null>;
  env?: NodeJS.ProcessEnv;
};

export function keepUpdating({ folder, version, workshop, git, env = process.env }: Around) {
  let newest: Newest | null = null;
  let wanted = false;
  let asked = false;
  /** Asked twice at once, GitHub is asked once. */
  let asking: Promise<Newest | NotAsked> | null = null;

  /** Fetches the released state into a git store, and reads it there. */
  async function fetched(program: string, repository: string, args: string[]) {
    const from = `${CORE}.git`;
    const { code } = await askGit(
      program,
      ["fetch", "--quiet", "--no-tags", ...args, from, `+main:${NEXT}`],
      { repository },
    );
    if (code !== 0) return null;
    const file = async (name: string) => {
      const said = await askGit(program, ["show", `${NEXT}:${name}`], { repository });
      return said.code === 0 ? said.out : null;
    };
    const card = await file("package.json");
    if (card === null) return null;
    const next = String((JSON.parse(card) as { version?: unknown }).version ?? "");
    return { version: next, brings: broughtSince((await file("CHANGES.md")) ?? "", version, next) };
  }

  /** The workshop, and a copy without git: looked at in a store of its own that goes again. */
  async function lookAside(program: string, hindered: Hindered): Promise<Newest | NotAsked> {
    const store = await mkdtemp(path.join(tmpdir(), "my-ux-newest-"));
    try {
      await askGit(program, ["init", "--quiet", "--bare", store]);
      const next = await fetched(program, store, ["--depth=1"]);
      if (!next) return "offline";
      return { ...next, isNew: isNewer(next.version, version), hindered };
    } finally {
      await rm(store, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    }
  }

  async function lookHere(program: string): Promise<Newest | NotAsked> {
    const next = await fetched(program, folder, ["--no-write-fetch-head"]);
    if (!next) return "offline";
    const ask = (...args: string[]) => askGit(program, args, { repository: folder });
    const holds = async (one: string, other: string) =>
      (await ask("merge-base", "--is-ancestor", one, other)).code === 0;
    // it is here already, or this one went on from it; or it is this very version, put right where nobody
    // meets it, in its checks or its notes: that comes along with the next
    if (!isNewer(next.version, version) || (await holds(NEXT, "HEAD")))
      return { ...next, isNew: false, hindered: null };
    if (!(await holds("HEAD", NEXT))) return { ...next, isNew: true, hindered: "apart" };
    const changed = (await ask("status", "--porcelain", "--untracked-files=no")).out
      .split("\n")
      .filter((line) => line.trim() && !line.endsWith(` ${LOCK}`));
    const hindered = changed.length ? "changed" : env.MYUX_STARTER ? null : "by-hand";
    return { ...next, isNew: true, hindered };
  }

  async function look(): Promise<Newest | NotAsked> {
    const program = await git();
    if (!program) return "no-git";
    if (workshop) return lookAside(program, "workshop");
    if (!existsSync(path.join(folder, ".git"))) return lookAside(program, "no-copy");
    return lookHere(program);
  }

  return {
    /** This MY.UX; and what became of an update, told by the starter. */
    async here(): Promise<Here> {
      const first = !asked;
      asked = true;
      const told = toldIn(env.MYUX_TOLD);
      const brought =
        told && "from" in told
          ? broughtSince(
              await readFile(path.join(folder, "CHANGES.md"), "utf8").catch(() => ""),
              told.from,
              version,
            )
          : [];
      return { version, workshop, told, first, brought };
    },

    /** Asks GitHub for the newest version. */
    async look(): Promise<Newest | NotAsked> {
      asking ??= look().finally(() => {
        asking = null;
      });
      const answer = await asking;
      newest = typeof answer === "string" ? null : answer;
      return answer;
    },

    /** Whether MY.UX may close for the version that was shown: it is new, and nothing hinders it. */
    want(): boolean {
      wanted = Boolean(newest?.isNew && newest.hindered === null);
      return wanted;
    },
    wants: () => wanted,

    /** The window has come up: the starter lets go of the version before. */
    up(): void {
      const file = env.MYUX_UP;
      if (!file || existsSync(file)) return;
      try {
        writeFileSync(file, "");
      } catch (error) {
        console.error(error);
      }
    },
  };
}
