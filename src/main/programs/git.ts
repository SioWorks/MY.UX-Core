import path from "node:path";
import { type Asking, aroundIt, askProgram, ends, programHere, type Said } from "./programs";

// GIT, ASKED IN ONE PLACE: the computer's own git, with the sign-in it already has. MY.UX brings
// none, sees no password, and lets git ask for none: a question nobody can answer would hold it
// for good. Whatever a repository brings along — hooks above all — is never run.

/**
 * This computer's git, by its whole path; null when there is none. A Mac without Apple's tools has
 * a git that only asks to install them, in a window of its own: that one is not taken for git.
 */
const findGit = () =>
  programHere(
    "git",
    async (full) =>
      process.platform !== "darwin" ||
      full !== "/usr/bin/git" ||
      (await ends("/usr/bin/xcode-select", ["-p"])) === 0,
  );

/** The sign-in gh holds, for git to ask after the person's own ways: nothing of it is written anywhere. */
let withGh: string[] = [];
export const helperOf = (gh: string | null): string[] =>
  gh
    ? [
        "-c",
        `credential.https://github.com.helper=!'${gh.replaceAll("\\", "/").replaceAll("'", "'\\''")}' auth git-credential`,
      ]
    : [];

/** The git found last, for a minute: a page of repositories asks for it with every question. None is not kept, so one put here just now is found. */
let had: { git: string; until: number } | null = null;
const KEPT_MS = 60_000;

export async function gitHere(): Promise<string | null> {
  if (had && Date.now() < had.until) return had.git;
  withGh = helperOf(await programHere("gh"));
  const git = await findGit();
  had = git ? { git, until: Date.now() + KEPT_MS } : null;
  return git;
}

/** Files at the side of a repository: where git notes what goes into a commit, in place of the repository's own; and, for a mere look, where it writes, while it still reads from the repository's store. */
export type Aside = { index: string; store?: { own: string; theirs: string } };

/** The person's own settings hold, but no question is asked, and no other repository is meant than the one named. */
function around(repository?: string, aside?: Aside): NodeJS.ProcessEnv {
  const env = aroundIt({
    // looking at a repository locks nothing in it: the person or an AI may be at work there
    GIT_OPTIONAL_LOCKS: "0",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    SSH_ASKPASS_REQUIRE: "never",
    GCM_INTERACTIVE: "never",
    GIT_CEILING_DIRECTORIES: repository && path.dirname(repository),
  });
  for (const name of Object.keys(env))
    if (
      /^git_(?:dir|work_tree|index_file|common_dir|object_directory|alternate_object_directories|namespace|prefix)$/i.test(
        name,
      )
    )
      delete env[name];
  // names handed over are names: a star in one is a star
  if (aside) Object.assign(env, { GIT_INDEX_FILE: aside.index, GIT_LITERAL_PATHSPECS: "1" });
  if (aside?.store)
    Object.assign(env, {
      GIT_OBJECT_DIRECTORY: aside.store.own,
      GIT_ALTERNATE_OBJECT_DIRECTORIES: aside.store.theirs,
    });
  return env;
}

/** Laid over the person's settings for every question: no hook of a repository, no watcher it names, and a line gone quiet for a minute is given up. */
const ALWAYS = [
  "core.hooksPath=/dev/null",
  "core.fsmonitor=false",
  "http.lowSpeedLimit=1",
  "http.lowSpeedTime=60",
  // git's own tidying would go on after it answered
  "gc.auto=0",
  "maintenance.auto=false",
].flatMap((setting) => ["-c", setting]);

/**
 * Asks git, and waits until it and all it started have ended. `repository` is the folder of the one
 * that is meant; one that is no repository is none, or git would take the home around it for it.
 * Without it git is in no repository, whose own settings would count as well. `aside`: files at
 * the side it uses in place of the repository's own.
 */
export const askGit = (
  git: string,
  args: string[],
  { repository, aside, ...asking }: Asking & { repository?: string; aside?: Aside } = {},
): Promise<Said> =>
  askProgram(git, [...ALWAYS, ...withGh, ...args], {
    ...asking,
    env: around(repository, aside),
    cwd: repository,
  });
