import { realpath } from "node:fs/promises";
import path from "node:path";
import { GITHUB, HOME_ITSELF } from "../../shared/github";
import { within } from "../disk/guard";
import { type Aside, askGit, gitHere } from "../programs/git";
import { type Asking, inTurn } from "../programs/programs";
import { linkOf, NotFetched } from "./fetching";

// A REPOSITORY, MEANT BY ITS NAME: the one way from what the window says — a name on the home's
// list, or the home itself — to its folder, and to asking git about it.

/** `findGit` finds this computer's git; four questions at once, the rest in turn. */
export function repositoryAt(findGit = gitHere) {
  const near = inTurn(4);
  return async function meant(home: string, name: string) {
    const link = await linkOf(home, name, findGit);
    if (!link) throw new NotFetched("missing");
    const folder = await realpath(
      name === HOME_ITSELF ? home : await within(home, `${GITHUB}/${name}`),
    );
    const git = await findGit();
    if (!git) throw new NotFetched("no-git");
    const ask = (args: string[], asking: Asking & { aside?: Aside } = {}) =>
      askGit(git, args, { ...asking, repository: folder });
    /** Its answer, or null when git says no. */
    const answer = async (...args: string[]) => {
      const { code, out } = await near(() => ask(args));
      return code === 0 ? out : null;
    };
    /** How many commits. What is named is a commit, and no file: on some disks a folder called `head` would be taken for HEAD. */
    const count = async (...what: string[]) =>
      Number((await answer("rev-list", "--count", ...what, "--"))?.trim() || 0);
    /** Asks GitHub, from outside the folder: Windows lets nobody move or throw away one a program stands in, and the answer may take long. */
    const askFar = (args: string[], asking: Asking) =>
      askGit(git, ["--git-dir", path.join(folder, ".git"), ...args], asking);
    return { link, folder, ask, askFar, answer, count };
  };
}

export type Meant = Awaited<ReturnType<ReturnType<typeof repositoryAt>>>;
