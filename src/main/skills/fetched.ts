import { rmSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Inner, type Licence, nameSaid } from "../../shared/borrowed";
import { filesOf, SKILL_FILE, skillNameOf } from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, Refused, textOf } from "../disk/guard";
import { NotFetched, whyNot } from "../github/fetching";
import { askGit, type gitHere } from "../programs/git";
import { insideOf } from "./brought";
import { inPlugin, type Known, type Minded, type Placed } from "./computer";
import { filesUnder, frontOf, readSkill } from "./skill";

// A STATE OF A REPOSITORY, LOOKED AT: git fetches that one state, nothing before it, and of a large
// repository only the folder that is meant with what lies over it, into a scratch folder of the computer.
// There it is read like any plugin, and nothing in it is run. It goes when another one is looked at, and
// with MY.UX itself. Only what the person takes comes into the home (`borrowed.ts`).

/** Long enough for a slow line, short enough to be believed. */
const PATIENCE = 120_000;

export type Fetched = {
  /** The scratch folder around it. */
  aside: string;
  /** The repository in it, at that state. */
  folder: string;
  from: string;
  commit: string;
  /** When that state was made. */
  made: string;
};

const clear = (folder: string) =>
  rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });

/** Shortcuts come as plain texts, large files kept apart are not asked for, and no filter of a repository runs. */
const PLAIN = ["core.symlinks=false", "filter.lfs.smudge=", "filter.lfs.required=false"].flatMap(
  (setting) => ["-c", setting],
);

/** Unless the person stopped it. */
const passOver = (error: unknown) => {
  if (error instanceof NotFetched && error.reason === "stopped") throw error;
};

export async function fetchState(
  wanted: { link: string; from: string; ref: string; path: string },
  findGit: typeof gitHere,
  signal: AbortSignal,
): Promise<Fetched> {
  const git = await findGit();
  if (!git) throw new NotFetched("no-git");
  // named by the program it belongs to: another MY.UX may be looking at something too
  const aside = await mkdtemp(path.join(await realpath(tmpdir()), `my-ux-looked-${process.pid}-`));
  // it bears its own name: a repository that is one skill is called by it
  const own = wanted.from.split("/")[1] ?? "";
  const folder = path.join(aside, isSafeName(own) ? own : "repository");
  const patient = AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]);
  const ask = async (...args: string[]) => {
    const { code, out, said } = await askGit(git, args, { repository: folder, signal: patient });
    if (signal.aborted) throw new NotFetched("stopped");
    if (patient.aborted) throw new NotFetched("offline");
    if (code !== 0) throw new NotFetched(whyNot(said));
    return out.trim();
  };
  try {
    await mkdir(folder);
    await ask("init", "-q");
    await ask("remote", "add", "origin", wanted.link);
    const inside = wanted.path ? insideOf(wanted.path) : null;
    const some = inside ? ["--filter=blob:none"] : [];
    if (inside) {
      // which files there are comes first, and their contents only for that folder
      await ask("config", "remote.origin.promisor", "true");
      await ask("config", "remote.origin.partialclonefilter", "blob:none");
    }
    await ask("fetch", "-q", "--depth", "1", "--no-tags", ...some, "origin", wanted.ref);
    // a git too old for it brings the whole of it
    if (inside) await ask("sparse-checkout", "set", "--cone", inside).catch(passOver);
    await ask(...PLAIN, "-c", "advice.detachedHead=false", "checkout", "-q", "FETCH_HEAD");
    const [commit = "", made = ""] = (await ask("log", "-1", "--format=%H %cI")).split(" ");
    // git is done with it: only the files are read from here on. Its own store is written locked, and
    // that would keep the folder from being cleared at once on Windows
    await clear(path.join(folder, ".git"));
    return { aside, folder, from: wanted.from, commit, made };
  } catch (error) {
    await clear(aside);
    throw error;
  }
}
/** The newest state of a repository, asked of GitHub without fetching anything. */
export async function newestOf(
  link: string,
  findGit: typeof gitHere,
  signal: AbortSignal,
): Promise<string> {
  const git = await findGit();
  if (!git) throw new NotFetched("no-git");
  const patient = AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]);
  const { code, out, said } = await askGit(git, ["ls-remote", link, "HEAD"], { signal: patient });
  if (signal.aborted) throw new NotFetched("stopped");
  if (patient.aborted) throw new NotFetched("offline");
  const [commit = ""] = out.trim().split(/\s/);
  if (code !== 0) throw new NotFetched(whyNot(said));
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new NotFetched("not-found");
  return commit;
}
export const letGo = (fetched: Fetched) => clear(fetched.aside);
/** At the very end of MY.UX, when nothing is waited for any more: what cannot be cleared stays, and never keeps MY.UX from closing. */
export function letGoNow({ aside }: Pick<Fetched, "aside">): void {
  try {
    rmSync(aside, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  } catch (error) {
    console.error(error);
  }
}

const isFile = async (...at: string[]) =>
  Boolean((await lstat(path.join(...at)).catch(() => null))?.isFile());
async function jsonAt(...at: string[]): Promise<Record<string, unknown>> {
  try {
    const read = JSON.parse(await readFile(path.join(...at), "utf8")) as unknown;
    return read && typeof read === "object" ? (read as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const textIn = (v: unknown) => (typeof v === "string" ? v : "");

/** The plugins a repository names in its own list, `marketplace.json`, those that lie in it. */
async function severalIn(folder: string): Promise<Inner[]> {
  const { plugins } = await jsonAt(folder, ".claude-plugin", "marketplace.json");
  const named = (Array.isArray(plugins) ? plugins : []).flatMap((p): Inner[] => {
    const one = (p ?? {}) as Record<string, unknown>;
    const at = insideOf(textIn(one.source));
    return at && textIn(one.name)
      ? [{ name: textIn(one.name), path: at, line: textIn(one.description).replace(/\s+/g, " ") }]
      : [];
  });
  const there = await Promise.all(
    named.map((n) => lstat(path.join(folder, ...n.path.split("/"))).catch(() => null)),
  );
  return named.filter((_, i) => there[i]?.isDirectory());
}

/** Every skill anywhere in a folder, for one that keeps them in no usual place. */
async function strewn(folder: string): Promise<Placed["skills"]> {
  const texts = (await filesUnder(folder)).filter((f) => f.endsWith(`/${SKILL_FILE}`));
  const read = await Promise.all(
    texts.map(async (file) => {
      const at = path.posix.dirname(file);
      const skill = await readSkill(path.join(folder, ...at.split("/")));
      return skill && { ...skill, at };
    }),
  );
  return read.filter((s) => s !== null);
}

/** One plugin, or one skill, or the skills of a repository that is no plugin, as the toolbox shows any; where several lie in it, their names. */
export async function lookInto(
  { folder }: Pick<Fetched, "folder">,
  at: string,
  mind: Minded,
  account: readonly Known[],
): Promise<{ several: Inner[]; set: Placed | null }> {
  const clean = at ? insideOf(at) : "";
  if (clean === null) throw new Refused("outside");
  let base = clean ? path.join(folder, ...clean.split("/")) : folder;
  if (!(await lstat(base).catch(() => null))?.isDirectory()) throw new Refused("missing");
  const card = await jsonAt(base, ".claude-plugin", "plugin.json");
  const own = skillNameOf(textIn(card.name) || path.basename(base));
  let read = await inPlugin(base, own, mind, account);
  if (!read.skills.length && (await isFile(base, SKILL_FILE))) {
    // the folder is the skill
    const skill = await readSkill(base);
    base = path.dirname(base);
    if (skill) read = { ...read, folder: base, skills: [skill], about: [] };
  } else if (!textIn(card.name) && !read.skills.length) {
    const several = await severalIn(base);
    if (several.length > 1) return { several, set: null };
    const [only] = several;
    if (only)
      return lookInto({ folder }, clean ? `${clean}/${only.path}` : only.path, mind, account);
    read = { ...read, skills: await strewn(base) };
  }
  const { skills, connectors, commands, helpers } = read;
  if (![skills, connectors, commands, helpers].some((all) => all.length))
    throw new Refused("missing");
  const set: Placed = {
    ...read,
    id: "looked",
    name: nameSaid(textIn(card.name) || own),
    called: own,
    where: "computer",
    kind: "plugin",
    enabled: true,
  };
  return { several: [], set };
}
const LICENCE_FILE = /^(?:licen[cs]e|copying|unlicense)(?:[.-][\w.-]+)?$/i;
/** What tells one licence from another, near its beginning. */
const LICENCES: [RegExp, Licence][] = [
  [/Apache License,?\s+Version 2\.0/i, { kind: "free", name: "Apache 2.0" }],
  [/Permission is hereby granted, free of charge/i, { kind: "free", name: "MIT" }],
  [/Redistribution and use in source and binary forms/i, { kind: "free", name: "BSD" }],
  [/Permission to use, copy, modify, and\/or distribute/i, { kind: "free", name: "ISC" }],
  [/released into the public domain|CC0 1\.0/i, { kind: "free", name: "Public domain" }],
  [/GNU AFFERO GENERAL PUBLIC LICENSE/i, { kind: "same", name: "AGPL" }],
  [/GNU LESSER GENERAL PUBLIC LICENSE/i, { kind: "same", name: "LGPL" }],
  [/GNU GENERAL PUBLIC LICENSE/i, { kind: "same", name: "GPL" }],
  [/Mozilla Public License/i, { kind: "same", name: "MPL" }],
];

/** The licence that holds for a folder of a repository: its own, else the next one over it. */
export async function licenceOf(
  { folder }: Pick<Fetched, "folder">,
  inside: string,
): Promise<{ licence: Licence; file: string | null }> {
  const names = inside.split("/").filter(Boolean);
  for (let deep = names.length; deep >= 0; deep--) {
    const at = path.join(folder, ...names.slice(0, deep));
    const name = (await readdir(at).catch((): string[] => [])).find((n) => LICENCE_FILE.test(n));
    if (!name || !(await isFile(at, name))) continue;
    const file = path.join(at, name);
    const text = await readFile(file, "utf8").catch(() => "");
    const known = LICENCES.find(([says]) => says.test(text.slice(0, 4000)))?.[1];
    return { licence: known ?? { kind: "own", name }, file };
  }
  return { licence: { kind: "none", name: "" }, file: null };
}

/** What a reader does not see in a text as it reads: a comment, letters without a width, or some that turn the line round. */
const UNSEEN =
  /<!--[\s\S]*?\S[\s\S]*?-->|[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]|[\u{E0000}-\u{E007F}]/u;
/** The texts of a plugin that hold such. */
export const hidesIn = (set: Placed) =>
  textsWith(
    set,
    filesOf(set).filter((f) => /\.md$/i.test(f)),
    (text) => UNSEEN.test(text),
  );

/** A line Claude runs in a program before it reads the text: !`git diff`, or a block opened with ```! */
const RUN_FIRST = /(?:^|\s)!`[^`\n]+`|^[ \t]*`{3,}!/m;
/** The texts an AI opens that have a program run just by that: by such a line, or by what their front asks for. */
export const atOnceIn = (set: Placed) =>
  textsWith(
    set,
    [
      ...set.skills.map((s) => `${s.at}/${SKILL_FILE}`),
      ...[...set.commands, ...set.helpers].map((b) => b.file),
    ],
    (text) => {
      const { front, body } = frontOf(text);
      return /^["']?hooks["']?\s*:/m.test(front) || RUN_FIRST.test(body);
    },
  );

async function textsWith(
  set: Placed,
  files: string[],
  has: (text: string) => boolean,
): Promise<string[]> {
  const found = await Promise.all(
    files.map(async (file) => {
      try {
        const full = path.join(set.folder, ...file.split("/"));
        if ((await lstat(full)).size > NOTE_LIMIT) return false;
        return has(textOf(await readFile(full)));
      } catch {
        return false;
      }
    }),
  );
  return [...new Set(files.filter((_, i) => found[i]))];
}
