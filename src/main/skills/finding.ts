import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { Finds, OnOffer } from "../../shared/borrowed";
import { onGitHub } from "../../shared/github";
import type { Places } from "./computer";

// FOUND BY A WORD: Claude keeps on this computer the list of plugins it offers, with where on GitHub each
// lies and the very state of it that was looked at. MY.UX searches that list and asks nobody. It is
// Claude's own note, in a form nobody promised: where it is gone, a link still leads there.

const LIST = /^plugin-directory-cache.*\.json$/;
const MOST_BYTES = 64 * 1024 * 1024;
/** The most that is shown of one search. */
const MOST = 60;

/** One of the list, with what only the engine needs: its link, and the state that was looked at. */
export type Listed = OnOffer & { link: string; path: string; commit: string | null };

type Json = Record<string, unknown>;
const at = (v: unknown, ...keys: string[]): unknown =>
  keys.reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Json)[k] : undefined), v);
const text = (v: unknown) => (typeof v === "string" ? v : "");

function listed(entry: unknown): Listed | null {
  const repository = onGitHub(text(at(entry, "source", "repository", "url")));
  const [id, name] = [text(at(entry, "id")), text(at(entry, "name")).trim()];
  if (!repository || !id || !name) return null;
  const by = text(at(entry, "checks", "review", "by", "type"));
  const commit = text(at(entry, "source", "repository", "reviewed_commit"));
  const review =
    at(entry, "checks", "review", "state") === "done" && (by === "anthropic" || by === "partner")
      ? by
      : null;
  return {
    id,
    name,
    line: text(at(entry, "summary")).replace(/\s+/g, " ").trim(),
    from: `${repository.owner}/${repository.name}`,
    link: repository.link,
    path: text(at(entry, "source", "repository", "path")),
    version: text(at(entry, "release", "version")) || null,
    // the list names a state for each; where nobody looked it through it is only an old one, and the newest is meant
    commit: review && /^[0-9a-f]{40}$/.test(commit) ? commit : null,
    review,
  };
}

/** The list as it was read last: read again only once it was written. */
let known: { file: string; at: number; all: Promise<Listed[]> } | null = null;

async function readAll(file: string): Promise<Listed[]> {
  const all = at(JSON.parse(await readFile(file, "utf8")), "listings");
  return (Array.isArray(all) ? all : []).map(listed).filter((l): l is Listed => l !== null);
}

export async function listOfClaude({ own }: Pick<Places, "own">): Promise<Listed[]> {
  const folder = path.join(own, ".claude", "plugins");
  const names = (await readdir(folder).catch((): string[] => [])).filter((n) => LIST.test(n));
  // the newest form of it
  const file = path.join(folder, names.sort().at(-1) ?? "none");
  const found = await stat(file).catch(() => null);
  if (!found?.isFile() || found.size > MOST_BYTES) return [];
  // several may ask at once: it is large, and read for all of them together
  if (known?.file !== file || known.at !== found.mtimeMs)
    known = { file, at: found.mtimeMs, all: readAll(file) };
  const mine = known;
  return mine.all.catch(() => {
    if (known === mine) known = null;
    return [];
  });
}

/** How near a plugin is to the words: it bears them as its name, they are in its name, in what it says of itself; null when a word is nowhere. */
function nearness(one: Listed, words: string[]): number | null {
  const name = one.name.toLowerCase();
  const all = `${name} ${one.line.toLowerCase()} ${one.from.toLowerCase()}`;
  if (!words.every((w) => all.includes(w))) return null;
  const said = words.join(" ");
  if (name === said) return 0;
  return words.every((w) => name.includes(w)) ? 1 : 2;
}

/** Those the words are in, the nearest first, among equals one that was looked at, then as the list has them. */
export function findIn(list: readonly Listed[], said: string): Finds {
  const words = said.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? list
        .flatMap((one, i) => {
          const near = nearness(one, words);
          return near === null ? [] : [{ one, near, i }];
        })
        .sort(
          (a, b) => a.near - b.near || Number(!a.one.review) - Number(!b.one.review) || a.i - b.i,
        )
    : [];
  return {
    // where each lies, and which state of it, stays in here
    offers: found
      .slice(0, MOST)
      .map(({ one: { link: _, path: __, commit: ___, ...offer } }) => offer),
    many: found.length,
    of: list.length,
  };
}
