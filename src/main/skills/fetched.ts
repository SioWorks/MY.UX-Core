import { rmSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Inner, type Licence, nameSaid } from "../../shared/borrowed";
import { filesOf, SKILL_FILE, skillNameOf } from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, Refused, textOf } from "../disk/guard";
import { NotFetched, whyNot } from "../github/fetching";
import { askGit, type gitHere } from "../programs/git";
import { listOf, saidOf, textAt } from "./brought";
import {
  type Inside,
  inPlugin,
  type Known,
  type Minded,
  objectOf,
  type Placed,
  serversIn,
} from "./computer";
import { filesUnder, frontOf, readSkill, skillsIn } from "./skill";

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

/** A path in a repository that is looked at. A folder of it may be hidden, as `.claude/skills` is, where a project keeps its own; null for git's own, for one that leads out, or that no system could hold. */
function inScratch(written: string): string | null {
  const names = written.split(/[\\/]/).filter((n) => n !== "" && n !== ".");
  const isRight = (n: string) => isSafeName(n.replace(/^\./, "")) && !/^\.git$/i.test(n);
  return names.length && names.every(isRight) ? names.join("/") : null;
}
/** Where a project keeps the skills it is itself worked on with, for Claude and for the others. */
const HIDDEN = [".claude", ".agents"];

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
    const inside = wanted.path ? inScratch(wanted.path) : null;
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

/** The plugins a repository names in its own list, `marketplace.json`, those that lie in it. */
async function severalIn(folder: string): Promise<Inner[]> {
  const { plugins } = await objectOf(path.join(folder, ".claude-plugin", "marketplace.json"));
  const named = listOf(plugins).flatMap((one): Inner[] => {
    const [at, name] = [inScratch(textAt(one, "source")), textAt(one, "name")];
    return at && name
      ? [{ name, path: at, line: textAt(one, "description").replace(/\s+/g, " ") }]
      : [];
  });
  const there = await Promise.all(
    named.map((n) => lstat(path.join(folder, ...n.path.split("/"))).catch(() => null)),
  );
  return named.filter((_, i) => there[i]?.isDirectory());
}

/** Every skill anywhere in a folder, for one that keeps them in no usual place. */
async function strewn(folder: string): Promise<Placed["skills"]> {
  const texts = (await filesUnder(folder, { only: SKILL_FILE })).filter((f) => f.includes("/"));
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
  const clean = at ? inScratch(at) : "";
  if (clean === null) throw new Refused("outside");
  const base = clean ? path.join(folder, ...clean.split("/")) : folder;
  if (!(await lstat(base).catch(() => null))?.isDirectory()) throw new Refused("missing");
  const card = await objectOf(path.join(base, ".claude-plugin", "plugin.json"));
  const its = textAt(card, "name");
  // a hidden folder names nothing: what lies in it is called by the one around it
  const around = clean.split("/").filter((n) => n && !n.startsWith("."));
  const own = skillNameOf(its || (around.at(-1) ?? path.basename(folder)));
  let read: Inside & Pick<Placed, "root"> = await inPlugin(base, own, mind, account);
  if (!read.skills.length && (await isFile(base, SKILL_FILE))) {
    // the folder is the skill: its files are named from the one around it, and so is all else that lies in it
    const skill = await readSkill(base);
    const from = <T extends { file: string | null }>(all: T[]) =>
      all.map((one) => ({ ...one, file: one.file && `${path.basename(base)}/${one.file}` }));
    if (skill)
      read = {
        ...read,
        folder: path.dirname(base),
        root: base,
        skills: [skill],
        commands: from(read.commands),
        helpers: from(read.helpers),
        runs: from(read.runs),
        about: [],
      };
  } else if (!its && !read.skills.length) {
    const several = await severalIn(base);
    if (several.length > 1) return { several, set: null };
    const [only] = several;
    if (only)
      return lookInto({ folder }, clean ? `${clean}/${only.path}` : only.path, mind, account);
    read = { ...read, skills: await strewn(base) };
  }
  const { skills, connectors, commands, helpers } = read;
  if (![skills, connectors, commands, helpers].some((all) => all.length)) {
    for (const place of HIDDEN)
      if ((await skillsIn(path.join(base, place, "skills"))).length)
        return lookInto({ folder }, clean ? `${clean}/${place}` : place, mind, account);
    throw new Refused("missing");
  }
  const set = await withCalls({
    ...read,
    id: "looked",
    name: nameSaid(its || own),
    called: own,
    where: "computer",
    kind: "plugin",
    enabled: true,
  });
  return { several: [], set };
}
/** What is looked at, with what its connectors would start on this computer. Of no other is it told: what the person set up may hold a key. */
export async function withCalls(set: Placed): Promise<Placed> {
  const servers = serversIn(await objectOf(path.join(set.root ?? set.folder, ".mcp.json")));
  const callsOf = (server: unknown): string | null => {
    const command = textAt(server, "command");
    const args = (server as { args?: unknown } | undefined)?.args;
    const more = (Array.isArray(args) ? args : []).filter((a) => typeof a === "string");
    const typed = more.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a));
    return command ? saidOf([command, ...typed].join(" ")) : null;
  };
  const connectors = set.connectors.map((c) => ({ ...c, calls: callsOf(servers[c.name]) }));
  return { ...set, connectors };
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
    return { licence: await licenceIn(file, name), file };
  }
  return { licence: { kind: "none", name: "" }, file: null };
}
async function licenceIn(file: string, name: string): Promise<Licence> {
  const text = await readFile(file, "utf8").catch(() => "");
  const known = LICENCES.find(([says]) => says.test(text.slice(0, 4000)))?.[1];
  return known ?? { kind: "own", name };
}
/** What tells a licence by its name alone, as a card writes it. */
const CALLED: [RegExp, Licence["kind"]][] = [
  [/^(?:MIT|ISC|0?BSD|Apache|Unlicense|CC0)\b/i, "free"],
  [/^(?:[AL]?GPL|MPL)\b/i, "same"],
];
/** The licence as it is told before anything is taken: one that a skill brings itself counts as well as the one over all of them; and where no file holds one, what the card says. */
export async function licenceFor(
  fetched: Pick<Fetched, "folder">,
  inside: string,
  set: Placed,
): Promise<Licence> {
  const { licence } = await licenceOf(fetched, inside);
  const own = await Promise.all(
    set.skills.map(({ at, beside }) => {
      const file = beside.find((b) => LICENCE_FILE.test(b.path))?.path;
      return file
        ? licenceIn(path.join(set.folder, ...at.split("/"), file), `${at}/${file}`)
        : null;
    }),
  );
  // the one that allows least goes first
  const least = own.find((l) => l?.kind === "own") ?? own.find((l) => l?.kind === "same");
  if (least) return least;
  if (licence.kind !== "none") return licence;
  const [first] = own;
  if (first && own.every((l) => l?.name === first.name)) return first;
  const card = await objectOf(path.join(set.root ?? set.folder, ".claude-plugin", "plugin.json"));
  const name = textAt(card, "license").trim();
  const kind = CALLED.find(([says]) => says.test(name))?.[1] ?? "own";
  return name ? { kind, name } : licence;
}

/** What a reader does not see in a text as it reads: letters without a width, some that turn the line round, or those that go with another one and can carry a whole sentence. */
const UNSEEN =
  /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]|[\u{E0000}-\u{E007F}]|[\u{E0100}-\u{E01EF}]/u;
/** Or a comment, closed or not. Gone through once from the front: a text of nothing but beginnings would hold MY.UX for hours. */
function hasComment(text: string): boolean {
  let at = text.indexOf("<!--");
  while (at >= 0) {
    const end = text.indexOf("-->", at + 4);
    if (/\S/.test(text.slice(at + 4, end < 0 ? undefined : end))) return true;
    at = end < 0 ? -1 : text.indexOf("<!--", end);
  }
  return false;
}
/** The texts of a plugin that hold such. */
export const hidesIn = (set: Placed) =>
  textsWith(
    set,
    filesOf(set).filter((f) => /\.md$/i.test(f)),
    (text) => UNSEEN.test(text) || hasComment(text),
  );

/** What Claude runs in a program before it reads the text, as its own program looks for it: !`git diff`, over several lines too, or a block opened with ```! wherever in a line. */
const RUN_FIRST = /(?<=^|\s)!`[^`]+`|```![\s\S]*?```/m;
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
