import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { GITHUB, type Loose, type NewRepository, onGitHub } from "../../shared/github";
import { isSafeName, Refused, within } from "../disk/guard";
import { askGit, gitHere } from "../programs/git";
import { aroundIt, askProgram, type Said } from "../programs/programs";
import type { keepRepositories } from "./fetching";
import { NotFetched, originOf, readList, repositoriesOf, startsNothing } from "./fetching";
import { ghHere, SAID_TO_GH, whyNotTold } from "./github";

// A NEW REPOSITORY on the person's GitHub: an empty one, fetched into the home; or one for a folder
// that lies among the repositories already, made by hand or by an AI, and is on no GitHub yet.
// Private, unless the person says otherwise. Of the folder nothing is sent by it: its files wait to
// be committed and pushed like any other's, with the look for keys before both.

/** What GitHub takes for a name; a space becomes a stroke, as GitHub itself would have it. */
export const nameFor = (said: string): string | null => {
  const name = said.trim().replace(/\s+/g, "-");
  return /^[\w.-]{1,100}$/.test(name) && !/^\.{1,2}$|\.git$/i.test(name) ? name : null;
};

/** The most GitHub takes of what a repository is. */
const LONGEST_WORDS = 350;
const PATIENCE_MS = 40_000;

/** Why GitHub made none, from gh's own words. */
export function whyNotMade(said: Pick<Said, "code" | "said">) {
  if (/already exists/i.test(said.said)) return "name-taken" as const;
  if (/HTTP 403|not (?:have|accessible)|scope/i.test(said.said)) return "no-right" as const;
  return whyNotTold(said);
}

export function keepCreating(
  repositories: ReturnType<typeof keepRepositories>,
  findGh = ghHere,
  ask = askProgram,
  findGit = gitHere,
) {
  /** The folder of this name among the repositories: a real one, and no shortcut. */
  async function folderOf(home: string, name: string): Promise<string> {
    if (!isSafeName(name)) throw new Refused("name");
    const full = await within(home, `${GITHUB}/${name}`);
    if (!(await lstat(full).catch(() => null))?.isDirectory()) throw new Refused("missing");
    return full;
  }

  return {
    /** The folders among the repositories that are on no list: with the link their git names, where it leads to GitHub. */
    async loose(home: string): Promise<Loose[]> {
      const room = await within(home, GITHUB).catch(() => null);
      const [list, git] = await Promise.all([readList(home), findGit()]);
      if (!room || !git) return [];
      const known = new Set((list ? repositoriesOf(list) : []).map((r) => r.name.toLowerCase()));
      const all = await readdir(room, { withFileTypes: true }).catch(() => []);
      const free = all.filter(
        (e) => e.isDirectory() && isSafeName(e.name) && !known.has(e.name.toLowerCase()),
      );
      return Promise.all(
        free.map(async ({ name }): Promise<Loose> => {
          const origin = await originOf(git, path.join(room, name));
          return { name, link: onGitHub(origin ?? "")?.link ?? null };
        }),
      );
    },

    /** Makes it on GitHub, and brings the two together. */
    async create(home: string, wanted: NewRepository): Promise<void> {
      const name = nameFor(wanted.name);
      if (!name) throw new NotFetched("bad-name");
      const [gh, git] = await Promise.all([findGh(), findGit()]);
      if (!git) throw new NotFetched("no-git");
      if (!gh) throw new NotFetched("no-gh");
      const folder = wanted.folder === null ? null : await folderOf(home, wanted.folder);
      // before GitHub is asked: a folder that belongs somewhere else already stays there
      if (folder && (await originOf(git, folder))) throw new NotFetched("elsewhere");
      if (folder) await startsNothing(git, folder);
      const words = wanted.words.replace(/\s+/g, " ").trim().slice(0, LONGEST_WORDS);
      const said = await ask(
        gh,
        [
          ...["repo", "create", name, wanted.isPublic ? "--public" : "--private"],
          ...(words ? ["--description", words] : []),
          // one with a first file can be fetched; for a folder GitHub's side must be empty
          ...(folder ? [] : ["--add-readme"]),
        ],
        { signal: AbortSignal.timeout(PATIENCE_MS), env: aroundIt(SAID_TO_GH) },
      );
      const made = onGitHub(
        said.out
          .trim()
          .split(/\s+/)
          .find((w) => w.includes("github.com/")) ?? "",
      );
      if (said.code !== 0 || !made) {
        const why = whyNotMade(said);
        if (why === "odd") console.error(said.out, said.said);
        throw new NotFetched(why);
      }
      if (!folder) {
        await repositories.fetch(home, made.link);
        return;
      }
      const inIt = async (...args: string[]) => {
        const { code, said } = await askGit(git, args, { repository: folder });
        if (code === 0) return;
        console.error(said);
        throw new NotFetched("git");
      };
      if (!(await lstat(path.join(folder, ".git")).catch(() => null)))
        await inIt("init", "-q", "-b", "main");
      await inIt("remote", "add", "origin", `${made.link}.git`);
      await repositories.putOnList(home, path.basename(folder), made.link);
    },
  };
}
