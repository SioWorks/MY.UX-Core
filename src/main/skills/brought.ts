import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { Brought, Run } from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, textOf } from "../disk/guard";
import { wordsIn } from "../notes/foundation";
import { filesUnder, frontOf, frontValue, lineWordsOf } from "./skill";

// WHAT A PLUGIN BRINGS BESIDE SKILLS AND CONNECTORS: the commands a person calls by their names, the
// helpers an AI hands work to, and the programs it has run by itself, each with the moment it runs at.
// Named from its own card and folders; nothing of it is ever started here.

export type Json = Record<string, unknown>;
export const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const listOf = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : []);
export const textAt = (v: unknown, key: string) =>
  isObject(v) && typeof v[key] === "string" ? (v[key] as string) : "";
const texts = (v: unknown): string[] =>
  typeof v === "string"
    ? [v]
    : Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string")
      : [];

/** A path a plugin writes, from its own folder: "./hooks/a.mjs" is "hooks/a.mjs". Null for one that leads out, or that no system could hold. */
export function insideOf(written: string): string | null {
  const names = written.split(/[\\/]/).filter((n) => n !== "" && n !== ".");
  return names.length && names.every(isSafeName) ? names.join("/") : null;
}

/** The texts of one kind: those its card names, a file or a folder of them; else all in the folder that is usual for it. */
export async function broughtIn(folder: string, named: unknown, usual: string): Promise<Brought[]> {
  const from = texts(named).flatMap((p) => insideOf(p) ?? []);
  const files = await Promise.all(
    (from.length ? from : [usual]).map(async (at) =>
      at.endsWith(".md")
        ? [at]
        : (await filesUnder(path.join(folder, at)))
            .filter((f) => f.endsWith(".md"))
            .map((f) => `${at}/${f}`),
    ),
  );
  const read = await Promise.all(
    [...new Set(files.flat())].map(async (file): Promise<Brought | null> => {
      try {
        const full = path.join(folder, ...file.split("/"));
        if ((await stat(full)).size > NOTE_LIMIT) return null;
        const { front, body } = frontOf(textOf(await readFile(full)));
        const line = frontValue(front, "description") ?? "";
        return {
          name: path.basename(file, ".md"),
          line,
          lineWords: lineWordsOf(front, line),
          words: wordsIn(body),
          file,
        };
      } catch {
        return null;
      }
    }),
  );
  return read.filter((b): b is Brought => b !== null);
}

/** The most that is told of what is run, where it is no file of the plugin's. */
const MOST_SAID = 160;
/**
 * What is run, in one line and no longer than one reads: cut, it says so. Letters that show nothing are
 * taken out, for some of them turn a line round, and it would read as another one.
 */
export function saidOf(run: string): string {
  const line = run
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();
  return line.length > MOST_SAID ? `${line.slice(0, MOST_SAID - 1)}…` : line;
}
/** A file of the plugin's in what is run: `node "${CLAUDE_PLUGIN_ROOT}/hooks/start.mjs"`. */
const OWN_FILE = /\$\{?CLAUDE_PLUGIN_ROOT\}?["']?[\\/]([^"'\s]+)/;

/** What these hooks run, one after the other: `{ SessionStart: [{ matcher, hooks: [{ command }] }] }`. */
export function runsIn(hooks: unknown): Run[] {
  const events = isObject(hooks) ? (isObject(hooks.hooks) ? hooks.hooks : hooks) : {};
  return Object.entries(events).flatMap(([event, groups]) =>
    listOf(groups).flatMap((group) =>
      listOf(group.hooks).map((one): Run => {
        const calls =
          textAt(one, "command") ||
          textAt(one, "prompt") ||
          textAt(one, "url") ||
          textAt(one, "type");
        const own = OWN_FILE.exec(calls)?.[1];
        return {
          event,
          only: textAt(group, "matcher"),
          calls: saidOf(calls),
          file: own ? insideOf(own) : null,
        };
      }),
    ),
  );
}

/** What these watchers run the whole session long: `[{ name, command }]`. */
export const watchersIn = (monitors: unknown): Run[] =>
  listOf(monitors).map((one) => ({
    event: "Monitor",
    only: "",
    calls: saidOf(textAt(one, "command")),
    file: insideOf(OWN_FILE.exec(textAt(one, "command"))?.[1] ?? ""),
  }));

/** What a plugin runs by itself: from its usual places, and from what its card names or holds itself. */
export async function runsOf(
  folder: string,
  card: Json,
  jsonOf: (file: string) => Promise<unknown>,
): Promise<Run[]> {
  const read = (usual: string, named: unknown) => {
    const files = new Set([usual, ...texts(named).flatMap((p) => insideOf(p) ?? [])]);
    return Promise.all([...files].map((f) => jsonOf(path.join(folder, ...f.split("/")))));
  };
  const monitors = isObject(card.experimental) ? card.experimental.monitors : card.monitors;
  const [hooks, watchers] = await Promise.all([
    read("hooks/hooks.json", card.hooks),
    read("monitors/monitors.json", monitors),
  ]);
  const runs = [
    ...[...hooks, card.hooks].flatMap(runsIn),
    ...[...watchers, monitors].flatMap(watchersIn),
  ];
  return Promise.all(
    runs.map(async (run) => {
      const isThere =
        run.file &&
        (await stat(path.join(folder, ...run.file.split("/"))).catch(() => null))?.isFile();
      return isThere ? run : { ...run, file: null };
    }),
  );
}
