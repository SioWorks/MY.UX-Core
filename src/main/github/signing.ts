import type { GitHubRefusal, SignedIn, Who } from "../../shared/github";
import { askGit, gitHere } from "../programs/git";
import { aroundIt, askProgram } from "../programs/programs";
import { NotFetched } from "./fetching";
import { askGh, ghHere, SAID_TO_GH, toGitHub, whyNotTold } from "./github";

// SIGNED IN TO GITHUB from the page, through GitHub's own program: gh asks GitHub for a one-time
// code, the person types it on GitHub's page and allows it there, and gh keeps what GitHub gives
// it — in the computer's own safe where there is one. MY.UX shows the code and waits. It sees no
// password and no sign-in, and hands none over.

/** Where GitHub asks for the code. Never taken from what a program says. */
export const DEVICE_PAGE = "https://github.com/login/device";

/** What gh is told: over https, as MY.UX fetches; and with the right to change what GitHub runs, for a commit that does is refused without it. */
const LOGIN = [
  ...["auth", "login", "--hostname", "github.com", "--web"],
  ...["--git-protocol", "https", "--skip-ssh-key", "--scopes", "workflow"],
];

const CODE = /one-time code: ([A-Z0-9]{4}-[A-Z0-9]{4})/;

/** Why nobody was signed in, from gh's own words. */
export function whyNotSigned(code: number | null, said: string): GitHubRefusal {
  if (/expired/i.test(said)) return "code-late";
  if (/access_denied|cancell?ed|denied/i.test(said)) return "code-refused";
  return whyNotTold({ code, said });
}

type Going = {
  stop: AbortController;
  code: Promise<string>;
  ended: Promise<SignedIn>;
};

/** `findGh` finds GitHub's program, `ask` runs it. */
export function keepSigning(
  findGh = ghHere,
  ask = askProgram,
  question = askGh,
  findGit = gitHere,
) {
  const hear = toGitHub(findGh, question);
  let going: Promise<Going> | null = null;
  /** One given up, until its program has ended: on Windows that takes a moment. */
  let ending: Promise<void> | null = null;
  let known: Promise<Who> | null = null;

  /** Whoever is signed in, as GitHub calls them; or what is missing. */
  async function look(): Promise<Who> {
    const said = await hear(
      { query: "query { viewer { login } }", said: {} },
      (answer): Who | null => {
        try {
          const { data } = JSON.parse(answer) as { data?: { viewer?: { login?: string } } };
          return data?.viewer?.login ? { who: data.viewer.login, missing: null } : null;
        } catch {
          return null;
        }
      },
    );
    if ("who" in said) return said;
    if (said.why === "no-gh" || said.why === "gh-sign-in") return { who: null, missing: said.why };
    throw new NotFetched(said.why);
  }
  function who(): Promise<Who> {
    const now = known ?? look();
    known = now;
    // only somebody signed in is kept: the rest may be mended any moment, in a terminal too
    const again = () => {
      if (known === now) known = null;
    };
    now.then((said) => said.missing && again(), again);
    return now;
  }

  async function begin(): Promise<Going> {
    const gh = await findGh();
    if (!gh) throw new NotFetched("no-gh");
    const stop = new AbortController();
    let told: (code: string) => void = () => undefined;
    let not: (error: unknown) => void = () => undefined;
    const code = new Promise<string>((done, failed) => {
      told = done;
      not = failed;
    });
    let words = "";
    const run = ask(gh, LOGIN, {
      signal: stop.signal,
      env: aroundIt(SAID_TO_GH),
      hear: (more) => {
        words += more;
        const found = CODE.exec(words)?.[1];
        if (found) told(found);
      },
    });
    const ended = run.then(async ({ code: end, said }): Promise<SignedIn> => {
      if (stop.signal.aborted) throw new NotFetched("stopped");
      if (end !== 0) {
        const why = whyNotSigned(end, said);
        if (why === "odd") console.error(said);
        throw new NotFetched(why);
      }
      known = null;
      const now = await who();
      if (!now.who) throw new NotFetched("odd");
      return { who: now.who, plain: /saved in plain text/i.test(said) };
    });
    // one that ends before it said a code says why in both
    ended.catch(not);
    code.catch(() => undefined);
    return { stop, code, ended };
  }

  return {
    who,

    /** Begins, and answers with the one-time code; begun already, with the same one. */
    async signIn(): Promise<string> {
      // the code of one given up is good for nothing any more
      await ending;
      if (!going) {
        const mine = begin();
        going = mine;
        mine
          .then((now) => now.ended)
          .catch(() => undefined)
          .finally(() => {
            if (going === mine) going = null;
          });
      }
      return (await going).code;
    },

    /** Answers when GitHub was told, and gh holds the sign-in; or why not. */
    async signedIn(): Promise<SignedIn> {
      if (!going) throw new NotFetched("stopped");
      return (await going).ended;
    },

    /**
     * Tells git on this computer whose commits these are: the person's name on GitHub, and the
     * address GitHub gives everybody, which shows no real one. Only what git does not know yet.
     */
    async nameMe(): Promise<void> {
      const git = await findGit();
      if (!git) throw new NotFetched("no-git");
      const said = await hear(
        { query: "query { viewer { login name databaseId } }", said: {} },
        (answer) => {
          try {
            const { data } = JSON.parse(answer) as {
              data?: { viewer?: { login: string; name: string | null; databaseId: number } };
            };
            return data?.viewer ?? null;
          } catch {
            return null;
          }
        },
      );
      if ("why" in said) throw new NotFetched(said.why);
      const { login, name, databaseId } = said;
      for (const [key, value] of [
        ["user.name", name?.trim() || login],
        ["user.email", `${databaseId}+${login}@users.noreply.github.com`],
      ] as const) {
        const has = await askGit(git, ["config", "--global", "--get", key]);
        if (has.out.trim()) continue;
        const { code, said } = await askGit(git, ["config", "--global", key, value]);
        if (code === 0) continue;
        console.error(said);
        throw new NotFetched("git");
      }
    },

    /** Signs out, in gh, and so for all that uses its sign-in on this computer. */
    async signOut(): Promise<void> {
      const now = await who();
      if (!now.who) return;
      const gh = await findGh();
      if (!gh) throw new NotFetched("no-gh");
      const { code, said } = await ask(
        gh,
        ["auth", "logout", "--hostname", "github.com", "--user", now.who],
        { env: aroundIt(SAID_TO_GH) },
      );
      known = null;
      if (code === 0) return;
      const why = whyNotTold({ code, said });
      if (why === "odd") console.error(said);
      throw new NotFetched(why);
    },

    async stop(): Promise<void> {
      const mine = going;
      if (!mine) return;
      const over = (async () => {
        const now = await mine.catch(() => null);
        now?.stop.abort();
        await now?.ended.catch(() => undefined);
        if (going === mine) going = null;
      })();
      ending = over;
      await over;
      if (ending === over) ending = null;
    },
    busy: () => going !== null,
  };
}
