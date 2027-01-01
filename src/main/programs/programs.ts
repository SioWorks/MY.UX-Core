import { type ChildProcess, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// THE PERSON'S OWN PROGRAMS that the engine asks — git, GitHub's own, gh, and Claude's: found, started
// without a question they could wait for, heard, and ended whole. Beside them only the system's own
// helpers are started, such as a Mac's `cp` (`disk/swap.ts`), and nothing a repository brings along.

/** Where they lie when the way a program is started leaves it out: a window opened from the Dock knows few places. */
const PLACES: Partial<Record<NodeJS.Platform, string[]>> = {
  darwin: ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"],
  linux: ["/usr/local/bin", "/usr/bin"],
  win32: ["C:\\Program Files\\Git\\cmd", "C:\\Program Files\\GitHub CLI"],
};

function placesOf(env: NodeJS.ProcessEnv): string[] {
  const said = Object.keys(env).find((name) => name.toUpperCase() === "PATH");
  const known = (said ? env[said] : "")?.split(path.delimiter).filter(path.isAbsolute) ?? [];
  return [...new Set([...known, ...(PLACES[process.platform] ?? [])])];
}

/** The surroundings a program is started in: the person's own, every place it may need, its words in English. */
export function aroundIt(own: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const others = Object.entries(process.env).filter(([name]) => !/^path$/i.test(name));
  return {
    ...Object.fromEntries(others),
    PATH: placesOf(process.env).join(path.delimiter),
    LC_ALL: "C",
    ...own,
  };
}

/** A program of this name, by its whole path; null when there is none that `counts`. */
export async function programHere(
  name: string,
  counts: (full: string) => boolean | Promise<boolean> = () => true,
): Promise<string | null> {
  for (const place of placesOf(process.env)) {
    const full = path.join(place, process.platform === "win32" ? `${name}.exe` : name);
    const there = await access(full, constants.X_OK).then(
      () => true,
      () => false,
    );
    if (there && (await counts(full))) return full;
  }
  return null;
}

/** Runs a program and says how it ended; nothing it says is kept. */
export const ends = (program: string, args: string[]) =>
  new Promise<number | null>((done) => {
    spawn(program, args, { stdio: "ignore" })
      .on("error", () => done(null))
      .on("exit", done);
  });

/** Ends a program and what it started: git hands its work to others, which would go on without it. */
function end(running: ChildProcess): void {
  const { pid } = running;
  if (pid === undefined) return;
  if (process.platform === "win32")
    spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" }).on("error", () =>
      running.kill(),
    );
  else
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      // ended by itself a moment ago
    }
}

/** What it may say of its work before it is cut: the end is what counts. */
const KEPT = 64 * 1024;

/** What it may answer: the files of a large repository that nothing leaves out. */
const ANSWER = 32 * 1024 * 1024;

export type Said = { code: number | null; out: string; said: string };

export type Asking = {
  /** Given its words about its work as they come. */
  hear?: (words: string) => void;
  /** Given its answer as it comes, however long: none of it is kept then. */
  take?: (words: string) => void;
  /** Handed to it to read. */
  input?: string;
  signal?: AbortSignal;
};

/** Asks a program, and waits until it and all it started have ended. */
export function askProgram(
  program: string,
  args: string[],
  {
    hear,
    take,
    input,
    signal,
    env,
    cwd = tmpdir(),
  }: Asking & { env: NodeJS.ProcessEnv; cwd?: string },
): Promise<Said> {
  return new Promise((done, failed) => {
    const running = spawn(program, args, {
      env,
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      // a group of its own, so that all of it can be ended at once
      detached: process.platform !== "win32",
      windowsHide: true,
    });
    let out = "";
    let said = "";
    running.stdout.setEncoding("utf8").on("data", (words: string) => {
      if (take) take(words);
      else if (out.length < ANSWER) out += words;
    });
    // one that ended before it had read everything says why in its own words
    running.stdin.on("error", () => undefined).end(input ?? "");
    running.stderr.setEncoding("utf8").on("data", (words: string) => {
      said = (said + words).slice(-KEPT);
      hear?.(words);
    });
    const stop = () => end(running);
    if (signal?.aborted) stop();
    signal?.addEventListener("abort", stop, { once: true });
    running.on("error", (error) => {
      signal?.removeEventListener("abort", stop);
      failed(error);
    });
    running.on("close", (code) => {
      signal?.removeEventListener("abort", stop);
      // ended from here, it has no number of its own: Windows gives it one all the same
      done({ code: signal?.aborted && code !== 0 ? null : code, out, said });
    });
  });
}

/** At most so many at once, the others in turn: a page may ask for many repositories. */
export function inTurn(most: number) {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (running >= most) await new Promise<void>((on) => waiting.push(on));
    else running++;
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
