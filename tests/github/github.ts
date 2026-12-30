import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// A MADE-UP GITHUB for the checks: a server on this computer that hands out scratch repositories
// the way GitHub does, and a scratch git setting that sends every github.com address to it. So git
// itself runs, over its real way, and nothing leaves the machine.

/** The person's own git settings are left out of it, the computer's too; and in gh nobody is signed in, so that it asks no one. */
export type GitSettings = {
  GIT_CONFIG_GLOBAL: string;
  GIT_CONFIG_NOSYSTEM: "1";
  GH_CONFIG_DIR: string;
  GH_TOKEN: "";
  GITHUB_TOKEN: "";
};

/** One line of git's own way of talking: its length first. */
const line = (words: string) => (words.length + 4).toString(16).padStart(4, "0") + words;

export async function madeUpGitHub() {
  const root = mkdtempSync(path.join(tmpdir(), "my-ux-github-"));
  /** How it behaves now: as it should, holding every repository back halfway, answering with this number, or only after so many milliseconds; and how many wait for that. */
  const now = { hold: false, answer: 0, slow: 0, waiting: 0 };
  const held = new Set<() => void>();

  const config = path.join(root, "gitconfig");
  const settings: GitSettings = {
    GIT_CONFIG_GLOBAL: config,
    GIT_CONFIG_NOSYSTEM: "1",
    GH_CONFIG_DIR: path.join(root, "gh"),
    GH_TOKEN: "",
    GITHUB_TOKEN: "",
  };
  /** Git by hand, in any folder, as somebody of the made-up world. */
  const git = (cwd: string, ...args: string[]): string => {
    const { status, stdout, stderr } = spawnSync(
      "git",
      ["-c", "user.name=Someone", "-c", "user.email=someone@example.com", ...args],
      { cwd, encoding: "utf8", env: { ...process.env, ...settings } },
    );
    if (status !== 0) throw new Error(`git ${args.join(" ")}: ${stderr}`);
    return stdout.trim();
  };

  const server = createServer(async (ask, answer) => {
    if (now.slow) {
      now.waiting++;
      await new Promise((done) => setTimeout(done, now.slow));
      now.waiting--;
    }
    const url = new URL(ask.url ?? "/", "http://made.up");
    const at = /^\/([\w-]+\/[\w.-]+?)(?:\.git)?\/(info\/refs|git-upload-pack)$/.exec(url.pathname);
    if (now.answer) return answer.writeHead(now.answer).end();
    const repository = path.join(root, `${at?.[1]}.git`);
    const refs = at?.[2] === "info/refs";
    // as GitHub: with `.git` at its end or without; and what is not there, and what is private, both ask who is there
    if (!at || spawnSync("git", ["-C", repository, "rev-parse"]).status !== 0)
      return answer.writeHead(401, { "WWW-Authenticate": 'Basic realm="GitHub"' }).end();
    answer.writeHead(200, {
      "Content-Type": `application/x-git-upload-pack-${refs ? "advertisement" : "result"}`,
    });
    if (refs) answer.write(`${line("# service=git-upload-pack\n")}0000`);
    const hands = spawn("git", [
      "upload-pack",
      "--stateless-rpc",
      ...(refs ? ["--advertise-refs"] : []),
      repository,
    ]);
    ask.pipe(hands.stdin);
    let sent = 0;
    hands.stdout.on("data", (bytes: Buffer) => {
      sent += bytes.length;
      answer.write(bytes);
      if (refs || !now.hold || sent < 200_000) return;
      hands.stdout.pause();
      const on = () => {
        held.delete(on);
        hands.stdout.resume();
      };
      held.add(on);
    });
    hands.stdout.on("end", () => answer.end());
    answer.on("close", () => hands.kill());
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as { port: number };

  writeFileSync(
    config,
    `[url "http://127.0.0.1:${port}/"]\n\tinsteadOf = https://github.com/\n[url "${pathToFileURL(root).href}/"]\n\tpushInsteadOf = https://github.com/\n[protocol]\n\tversion = 0\n`,
  );

  // a program of gh's name to be found, on a computer without one: a check that lets it speak has
  // the stand-in started in its place (`gh.cjs`)
  const programs = path.join(root, "programs");
  const answers = path.join(root, "answers");
  for (const folder of [programs, answers]) mkdirSync(folder);
  writeFileSync(path.join(programs, process.platform === "win32" ? "gh.exe" : "gh"), "", {
    mode: 0o755,
  });
  const PATH = Object.keys(process.env).find((name) => name.toUpperCase() === "PATH") ?? "PATH";

  return {
    root,
    settings,
    /** The same, with gh found on this computer; what it says of each repository is in `answers`. */
    withGh: {
      ...settings,
      [PATH]: [programs, process.env[PATH]].join(path.delimiter),
    } as Record<string, string>,
    answers,
    /** What GitHub knows of a repository from now on. */
    tell(repository: string, answer: string): void {
      writeFileSync(path.join(answers, `${repository.replaceAll("/", "+")}.json`), answer);
    },
    /** What it knows once a request to it is done, and not before. */
    tellThen(request: string, answers: Record<string, string>): void {
      this.tell(`then/${request}`, JSON.stringify(answers));
    },
    /** And nothing of it any more. */
    untell(repository: string): void {
      rmSync(path.join(answers, `${repository.replaceAll("/", "+")}.json`));
    },
    now,
    /** Puts a repository there, with these files in one commit. */
    put(repository: string, files: Record<string, string | Buffer>): void {
      const work = mkdtempSync(path.join(root, "work-"));
      for (const [name, what] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(work, name)), { recursive: true });
        writeFileSync(path.join(work, name), what);
      }
      this.putFolder(repository, work);
      rmSync(work, { recursive: true, force: true });
    },
    /** The same for a folder as it lies, shortcuts and all. */
    putFolder(repository: string, work: string): void {
      git(work, "init", "-q", "-b", "main");
      git(work, "add", "-A");
      git(work, "commit", "-q", "-m", "The first");
      mkdirSync(path.dirname(path.join(root, repository)), { recursive: true });
      git(root, "clone", "-q", "--bare", work, `${repository}.git`);
      // as GitHub does, it hands out any state it is asked for by its number
      git(path.join(root, `${repository}.git`), "config", "uploadpack.allowAnySHA1InWant", "true");
      // and only what is asked for of it
      git(path.join(root, `${repository}.git`), "config", "uploadpack.allowFilter", "true");
    },
    /** One more commit there, as from another computer. */
    goOn(repository: string, files: Record<string, string>, words = "One more"): void {
      const work = mkdtempSync(path.join(root, "work-"));
      git(root, "clone", "-q", path.join(root, `${repository}.git`), work);
      for (const [name, what] of Object.entries(files)) writeFileSync(path.join(work, name), what);
      git(work, "add", "-A");
      git(work, "commit", "-q", "-m", words);
      git(work, "push", "-q", path.join(root, `${repository}.git`), "HEAD");
      rmSync(work, { recursive: true, force: true });
    },
    git,
    /** Lets the ones held back go on. */
    letGo(): void {
      now.hold = false;
      for (const on of [...held]) on();
    },
    async close(): Promise<void> {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      const wrong = path.join(answers, "went-wrong");
      const words = existsSync(wrong) ? readFileSync(wrong, "utf8") : null;
      rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
      if (words) throw new Error(`The stand-in for gh went wrong: ${words}`);
    },
  };
}

export type MadeUpGitHub = Awaited<ReturnType<typeof madeUpGitHub>>;
