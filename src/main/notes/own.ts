import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { OwnFile, OwnFiles } from "../../shared/bridge";
import { wroteIn } from "../../shared/written";
import { readKept } from "../disk/kept";
import { swapIn } from "../disk/swap";

// MY.UX'S OWN FILES, to read: what it is, and the rules it is built by. They stand in the
// program's own folder, outside every home — so the window names no path here, only one of these
// three, and nothing is ever written to them. As each was last seen is kept on this computer:
// what an update changed is shown against it, until the person has seen it. A file met for the
// first time counts as seen: there is nothing to compare it with.

/** The files, in the order they are shown. */
export const OWN = ["README.md", "AGENTS.md", "CLAUDE.md"] as const;

/** A file as it was last seen, and in which version of MY.UX. */
type Seen = { version: string; text: string };

const isSeen = (v: unknown): v is Seen =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Seen).version === "string" &&
  typeof (v as Seen).text === "string";

/** MY.UX's own files, read from `folder`; what was seen of them, kept in `file`. */
export function keepOwn(folder: string, file: string, version: string) {
  async function seen(): Promise<Record<string, Seen>> {
    // none yet: all of it counts as seen
    const raw = (await readKept(file)) ?? {};
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, Seen] => isSeen(e[1])));
  }
  async function keep(now: Record<string, Seen>): Promise<void> {
    await mkdir(path.dirname(file), { recursive: true });
    await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, `${JSON.stringify(now, null, 2)}\n`);
  }
  /** The files there are; a program packed without one shows the others. */
  async function texts(): Promise<[string, string][]> {
    const all = await Promise.all(
      OWN.map(async (name): Promise<[string, string] | null> => {
        try {
          return [name, await readFile(path.join(folder, name), "utf8")];
        } catch {
          return null;
        }
      }),
    );
    return all.filter((one) => one !== null);
  }

  // one after another, in the order they were asked
  let working: Promise<unknown> = Promise.resolve();
  function next<T>(work: () => Promise<T>): Promise<T> {
    const run = working.then(work);
    working = run.catch(() => undefined);
    return run;
  }

  return {
    /** Every file as it stands, with what changed since it was last seen. */
    read: (): Promise<OwnFiles> =>
      next(async () => {
        const had = await seen();
        const there = await texts();
        const files: OwnFile[] = there.map(([name, text]) => {
          const last = had[name];
          const marks = last && wroteIn(null, last.text, text, "");
          return {
            name,
            text,
            places: marks?.places ?? [],
            since: marks ? (last?.version ?? null) : null,
          };
        });
        const first = there.filter(([name]) => !had[name]);
        if (first.length) {
          for (const [name, text] of first) had[name] = { version, text };
          await keep(had);
        }
        return { version, files };
      }),

    /** The person has seen these files as they stand now. */
    seen: (names: readonly string[]): Promise<void> =>
      next(async () => {
        const had = await seen();
        for (const [name, text] of await texts())
          if (names.includes(name)) had[name] = { version, text };
        await keep(had);
      }),
  };
}
