import { randomUUID } from "node:crypto";
import {
  copyFile,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  BORROWED,
  BORROWED_LIST,
  careNote,
  connectorPart,
  type HeldAt,
  isOffAt,
  nameSaid,
  OFF,
  partsOf,
} from "../../shared/borrowed";
import {
  isSkillName,
  SKILL_AIS,
  SKILL_FILE,
  type SkillAi,
  type Switched,
} from "../../shared/skills";
import { isSafeName, NOTE_LIMIT, Refused, textOf, within } from "../disk/guard";
import { moveHeld, swapIn } from "../disk/swap";
import { inPlugin, type Known, type Minded, type Placed } from "./computer";
import { type Fetched, licenceOf } from "./fetched";
import { filesUnder } from "./skill";

// WHAT WAS TAKEN FROM OTHERS: in the home, in `borrowed/`, a folder for each, with only what was taken of
// it. It is a plugin of its own that way, so what belongs together stays together, and an AI is given it by
// one shortcut. It stays as it was taken until the person takes something else. What is switched off in it
// lies in its folder `off/`, where no AI looks. Nothing here is ever run.

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const textAt = (v: unknown, key: string) =>
  isObject(v) && typeof v[key] === "string" ? (v[key] as string) : "";
export async function jsonOf(file: string): Promise<Json> {
  try {
    const read = JSON.parse(await readFile(file, "utf8")) as unknown;
    return isObject(read) ? read : {};
  } catch {
    return {};
  }
}
const at = (folder: string, ...of: string[]) =>
  path.join(folder, ...of.flatMap((p) => p.split("/")));
const isThere = (full: string) =>
  lstat(full).then(
    () => true,
    () => false,
  );
const asJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
/** Where a plugin says who it is, and which connectors it brings: Claude wants both just there. */
const CARD = ".claude-plugin/plugin.json";
const SERVERS = ".mcp.json";

// ---- the list

const FORMAT = 1;
type Listed = Omit<HeldAt, "box">;
type List = {
  format: number;
  borrowed: Record<string, Listed>;
  /** Skills of the person's own that began as a borrowed one: which folder in `borrowed/` each is from. */
  mine?: Record<string, string>;
};

async function readList(home: string): Promise<List & Json> {
  const file = at(home, BORROWED_LIST);
  if (!(await isThere(file))) return { format: FORMAT, borrowed: {} };
  const read = await jsonOf(file);
  // one of a later MY.UX, or one that cannot be read, is never written over
  if (!isObject(read.borrowed) || Number(read.format) > FORMAT) throw new Refused("changed");
  return read as List & Json;
}
async function writeList(
  home: string,
  change: (all: Record<string, Listed>, list: List) => void,
): Promise<void> {
  const list = await readList(home);
  change(list.borrowed, list);
  const file = await within(home, BORROWED_LIST).catch(async () => {
    await mkdir(at(home, path.posix.dirname(BORROWED_LIST)), { recursive: true });
    return within(home, BORROWED_LIST);
  });
  await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, asJson(list));
}

/** The newer state the person does not want: it is not told of again. */
export const stayAt = (home: string, box: string, commit: string): Promise<void> =>
  writeList(home, (all) => {
    const its = all[box];
    if (!its) throw new Refused("missing");
    its.stay = commit;
  });
/** Which of the person's own skills began as a borrowed one. */
export const begunOf = async (home: string): Promise<Record<string, string>> => {
  const { mine } = await readList(home).catch((): Partial<List> => ({}));
  return isObject(mine) ? (mine as Record<string, string>) : {};
};
export const noteBegun = (home: string, folder: string, box: string): Promise<void> =>
  writeList(home, (_, list) => {
    list.mine = { ...list.mine, [folder]: box };
  });

// ---- how an AI is given one: by a shortcut to the whole folder; one that knows no plugins, by one to each skill

const placeOf = (own: string, ai: SkillAi, name: string) =>
  at(own, SKILL_AIS.find((a) => a.id === ai)?.place ?? "", name);

async function leads(link: string, to: string): Promise<Switched> {
  const there = await lstat(link).catch(() => null);
  if (!there) return "off";
  if (!there.isSymbolicLink()) return "taken";
  const [now, wanted] = await Promise.all([link, to].map((p) => realpath(p).catch(() => null)));
  if (now === null) return "off";
  return now === wanted ? "on" : "taken";
}
const linkTo = async (link: string, to: string) => {
  await mkdir(path.dirname(link), { recursive: true });
  // nothing stands there but, at most, a shortcut that leads nowhere
  if (await isThere(link)) await unlink(link);
  await symlink(await realpath(to), link, process.platform === "win32" ? "junction" : "dir");
};

/** The shortcuts one AI needs for a folder: where each stands, and where it leads. */
async function linksOf(home: string, own: string, box: string, ai: SkillAi) {
  const folder = at(home, BORROWED, box);
  if (ai === "claude") return [{ link: placeOf(own, ai, box), to: folder }];
  const skills = await readdir(at(folder, "skills")).catch((): string[] => []);
  return skills
    .filter(isSafeName)
    .map((name) => ({ link: placeOf(own, ai, name), to: at(folder, "skills", name) }));
}
async function switchedFor(home: string, own: string, box: string, ai: SkillAi): Promise<Switched> {
  const all = await Promise.all(
    (await linksOf(home, own, box, ai)).map(({ link, to }) => leads(link, to)),
  );
  if (all.includes("taken")) return "taken";
  return all.length > 0 && all.every((s) => s === "on") ? "on" : "off";
}

export async function switchBox(
  home: string,
  own: string,
  box: string,
  ai: SkillAi,
  on: boolean,
): Promise<void> {
  await boxAt(home, box);
  const links = await linksOf(home, own, box, ai);
  const now = await Promise.all(links.map(({ link, to }) => leads(link, to)));
  if (on && now.includes("taken")) throw new Refused("exists");
  for (const [i, { link, to }] of links.entries()) {
    if (on && now[i] !== "on") await linkTo(link, to);
    if (!on && now[i] === "on") await unlink(link);
  }
}

// ---- what is there

/** The folder of one, checked to be one name in `borrowed/`. */
async function boxAt(home: string, box: string): Promise<string> {
  if (!isSafeName(box)) throw new Refused("name");
  const folder = await within(home, `${BORROWED}/${box}`);
  if (!(await stat(folder).catch(() => null))?.isDirectory()) throw new Refused("missing");
  return folder;
}
export const boxId = (box: string) => `${BORROWED}/${box}`;
const under = (file: string) => `${OFF}/${file}`;

export async function borrowedSets(
  home: string,
  own: string,
  mind: Minded,
  account: readonly Known[],
): Promise<Placed[]> {
  const entries = await readdir(at(home, BORROWED), { withFileTypes: true }).catch(() => []);
  const boxes = entries
    .filter((e) => e.isDirectory() && isSafeName(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
  const list = await readList(home).catch((): List => ({ format: FORMAT, borrowed: {} }));
  return Promise.all(
    boxes.map(async (box): Promise<Placed> => {
      const folder = at(home, BORROWED, box);
      const [on, off, forClaude, forOthers, hasNote] = await Promise.all([
        inPlugin(folder, box, mind, account),
        inPlugin(at(folder, OFF), box, mind, account),
        switchedFor(home, own, box, "claude"),
        switchedFor(home, own, box, "others"),
        isThere(at(home, careNote(box))),
      ]);
      const known = list.borrowed[box];
      const byName = <T extends { name: string }>(all: T[]) =>
        all.sort((a, b) => a.name.localeCompare(b.name));
      return {
        ...on,
        skills: byName([...on.skills, ...off.skills.map((s) => ({ ...s, at: under(s.at) }))]),
        commands: byName([
          ...on.commands,
          ...off.commands.map((c) => ({ ...c, file: under(c.file) })),
        ]),
        helpers: byName([
          ...on.helpers,
          ...off.helpers.map((h) => ({ ...h, file: under(h.file) })),
        ]),
        connectors: byName([
          ...on.connectors,
          ...off.connectors.map((c) => ({ ...c, off: true as const })),
        ]),
        id: boxId(box),
        name: nameSaid(box),
        called: box,
        where: "home",
        kind: "plugin",
        enabled: [forClaude, forOthers].includes("on"),
        held: {
          box,
          from: textAt(known, "from") || null,
          path: textAt(known, "path"),
          commit: textAt(known, "commit"),
          at: textAt(known, "at"),
          made: textAt(known, "made"),
          stay: textAt(known, "stay"),
          on: { claude: forClaude, others: forOthers },
          note: hasNote ? careNote(box) : null,
          news: null,
        },
      };
    }),
  );
}

/**
 * Claude's own program names a borrowed one too, by the shortcut that leads to it: here it stands once, as
 * what it is. What it named is remembered for a moment, so one whose shortcut is gone by now is left out too.
 */
export async function besidesBorrowed(home: string, sets: Placed[]): Promise<Placed[]> {
  const room = await realpath(at(home, BORROWED)).catch(() => null);
  const real = await Promise.all(sets.map((s) => realpath(s.folder).catch(() => null)));
  return sets.filter(({ id }, i) => {
    const folder = real[i] ?? null;
    return folder === null ? !id.endsWith("@skills-dir") : path.dirname(folder) !== room;
  });
}

// ---- taken

/** The most of one that comes into the home. */
const MOST_BYTES = 30 * 1024 * 1024;
const MOST_FILES = 2000;

/** The files of the plugin that a text leans on, outside its own folder: named from the plugin's root, or by a way up; a full stop after one ends the sentence. */
const FROM_ROOT = /\$\{?CLAUDE_PLUGIN_ROOT\}?["']?\/([\w./-]+)/g;
const WAY_UP = /\]\((\.\.\/[^)\s#]+)/g;
function leansOn(text: string, file: string): string[] {
  const near = path.posix.dirname(file);
  return [
    ...[...text.matchAll(FROM_ROOT)].map((m) => m[1] ?? ""),
    ...[...text.matchAll(WAY_UP)].map((m) => path.posix.join(near, m[1] ?? "")),
  ]
    .map((p) => path.posix.normalize(p).replace(/[./]+$/, ""))
    .filter((p) => p?.split("/").every(isSafeName));
}

/** Where an AI takes things from unasked, or finds programs under any name: nothing of a borrowed one lies there. */
const UNASKED = new Set([
  "hooks",
  "monitors",
  "output-styles",
  "workflows",
  "bin",
  "settings.json",
]);
/** A name as a disk may read it that knows no capitals. */
const plainly = (name: string) => name.normalize("NFKC").toLowerCase();

/**
 * What a text leans on comes along, but only to be read: whatever would run by itself goes again, and
 * so does a skill, a command or a helper nobody chose. It is looked for in what lies there now, so that
 * no way of writing a name leads past it.
 */
async function onlyChosen(aside: string, chosen: ReadonlySet<string>): Promise<void> {
  const drop = (...of: string[]) => rm(at(aside, ...of), { recursive: true, force: true });
  for (const top of await readdir(aside)) {
    const name = plainly(top);
    if (UNASKED.has(name)) await drop(top);
    if (!["skills", "commands", "agents"].includes(name)) continue;
    for (const one of await readdir(at(aside, top)))
      if (chosen.has(`${top}/${one}`)) continue;
      else if (name !== "skills") await drop(top, one);
      else
        for (const file of await readdir(at(aside, top, one)).catch((): string[] => []))
          if (plainly(file) === plainly(SKILL_FILE)) await drop(top, one, file);
  }
}

type Source = { fetched: Fetched; path: string; set: Placed };

/** A part of a plugin as it is called once it is taken: each kind lies in its usual folder. */
function takenAs(set: Placed, part: string): string {
  const name = path.posix.basename(part);
  if (set.skills.some((s) => s.at === part)) return `skills/${name}`;
  if (set.commands.some((c) => c.file === part)) return `commands/${name}`;
  if (set.helpers.some((h) => h.file === part)) return `agents/${name}`;
  return part;
}
const inUse = (part: string) => (isOffAt(part) ? part.slice(OFF.length + 1) : part);
/** Of what is looked at, the parts that are held already, by their names there; and those held that are not in it any more. */
export function sameParts(held: Placed, set: Placed): { parts: string[]; gone: string[] } {
  const had = partsOf(held).map(inUse);
  const parts = partsOf(set).filter((p) => had.includes(takenAs(set, p)));
  const there = parts.map((p) => takenAs(set, p));
  return { parts, gone: had.filter((p) => !there.includes(p)) };
}

/** Makes a folder with just these parts of what is looked at, each skill whole, and what they lean on: a plugin of its own. */
export async function gather(
  aside: string,
  { fetched, path: inside, set }: Source,
  parts: readonly string[],
): Promise<void> {
  const wanted = new Set(parts);
  const skills = set.skills.filter((s) => wanted.has(s.at));
  const texts = [...set.commands, ...set.helpers].filter((b) => wanted.has(b.file));
  const connectors = set.connectors.filter((c) => wanted.has(connectorPart(c.name)));
  if (!skills.length && !texts.length && !connectors.length) throw new Refused("missing");
  let bytes = 0;
  let files = 0;
  const copy = async (source: string, to: string) => {
    const found = await lstat(source).catch(() => null);
    if (!found?.isFile()) return;
    bytes += found.size;
    if (bytes > MOST_BYTES || ++files > MOST_FILES) throw new Refused("too-large");
    const target = at(aside, to);
    if (await isThere(target)) return;
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
  };
  const copyAll = async (folder: string, to: string) => {
    for (const file of await filesUnder(folder)) await copy(at(folder, file), `${to}/${file}`);
  };
  const textOfFile = async (file: string) => {
    const full = at(set.folder, file);
    const found = await lstat(full).catch(() => null);
    if (!found?.isFile() || found.size > NOTE_LIMIT) return "";
    return readFile(full).then(textOf, () => "");
  };
  await mkdir(aside);
  const lean: string[] = [];
  const chosen = new Set<string>();
  for (const skill of skills) {
    const to = `skills/${path.posix.basename(skill.at)}`;
    chosen.add(to);
    await copyAll(at(set.folder, skill.at), to);
    lean.push(
      ...leansOn(await textOfFile(`${skill.at}/${SKILL_FILE}`), `${skill.at}/${SKILL_FILE}`),
    );
  }
  for (const { file } of texts) {
    const usual = set.commands.some((c) => c.file === file) ? "commands" : "agents";
    const to = `${usual}/${path.posix.basename(file)}`;
    chosen.add(to);
    await copy(at(set.folder, file), to);
    lean.push(...leansOn(await textOfFile(file), file));
  }
  for (const file of new Set(lean)) {
    if (/^(?:skills|commands|agents)$/i.test(file)) continue;
    const full = at(set.folder, file);
    if ((await lstat(full).catch(() => null))?.isDirectory()) await copyAll(full, file);
    else await copy(full, file);
  }
  await onlyChosen(aside, chosen);
  const { licence, file } = await licenceOf(fetched, inside);
  if (file) await copy(file, path.basename(file));
  for (const name of set.about) await copy(at(set.folder, name), name);

  const card = await jsonOf(at(set.folder, CARD));
  await mkdir(path.dirname(at(aside, CARD)), { recursive: true });
  await writeFile(
    at(aside, CARD),
    asJson({
      name: set.called,
      ...(set.version ? { version: set.version } : {}),
      description: textAt(card, "description") || `From ${fetched.from} on GitHub`,
      ...(isObject(card.author) ? { author: card.author } : {}),
      repository: `https://github.com/${fetched.from}`,
      ...(licence.name ? { license: textAt(card, "license") || licence.name } : {}),
    }),
  );
  if (connectors.length) {
    const all = serversIn(await jsonOf(at(set.folder, SERVERS)));
    const taken = connectors.map((c) => [c.name, all[c.name]]);
    await writeFile(at(aside, SERVERS), asJson({ mcpServers: Object.fromEntries(taken) }));
  }
}

/**
 * Takes these parts of what is looked at into `borrowed/`: made aside, and only when all of it is there
 * moved into its place. One taken from the same place before makes way, into the computer's bin; what was
 * switched off in it stays off.
 */
export async function takeParts(
  home: string,
  own: string,
  source: Source,
  parts: readonly string[],
  toBin: (full: string) => Promise<void>,
  today = new Date(),
): Promise<string> {
  const { fetched, path: inside, set } = source;
  const box = set.called;
  if (!isSkillName(box) || !isSafeName(box)) throw new Refused("name");

  const list = await readList(home);
  const there = at(home, BORROWED, box);
  const isAgain = await isThere(there);
  // another's of the same name, or one nobody knows the way of, is never written over
  if (isAgain && list.borrowed[box]?.from !== fetched.from) throw new Refused("exists");
  const before = isAgain
    ? await inPlugin(at(there, OFF), box, { waits: new Set(), opened: null }, [])
    : null;

  await mkdir(at(home, BORROWED), { recursive: true });
  const aside = at(home, BORROWED, `.${randomUUID().slice(0, 8)}.myux-coming`);
  try {
    await gather(aside, source, parts);
    if (isAgain) await toBin(there);
    await moveHeld(aside, there);
  } catch (error) {
    await rm(aside, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    throw error;
  }
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
  await writeList(home, (all) => {
    all[box] = {
      from: fetched.from,
      path: inside,
      commit: fetched.commit,
      at: day,
      made: fetched.made,
    };
  });
  const taken = new Set(parts.map((p) => takenAs(set, p)));
  for (const part of before ? partsOf({ ...set, ...before }) : [])
    if (taken.has(part)) await switchPart(home, own, box, part, false);
  return box;
}

/** What a `.mcp.json` names: under `mcpServers`, or right there. */
export const serversIn = (read: Json): Json => (isObject(read.mcpServers) ? read.mcpServers : read);

// ---- one part, on or off

/** Moves one part of a borrowed folder into its `off/`, or back. */
export async function switchPart(
  home: string,
  own: string,
  box: string,
  part: string,
  on: boolean,
): Promise<void> {
  const folder = await boxAt(home, box);
  if (part.startsWith("connector:")) return switchConnector(folder, part.slice(10), on);
  if (on !== isOffAt(part)) return;
  const other = on ? part.slice(OFF.length + 1) : under(part);
  if (!/^(?:off\/)?(?:skills\/[^/]+|(?:commands|agents)\/[^/]+\.md)$/.test(part))
    throw new Refused("name");
  const [now, then] = await Promise.all(
    [part, other].map((p) => within(home, `${BORROWED}/${box}/${p}`).catch(() => at(folder, p))),
  );
  if (!now || !then || !(await isThere(now))) throw new Refused("missing");
  if (await isThere(then)) throw new Refused("exists");
  await mkdir(path.dirname(then), { recursive: true });
  // an AI that is given each skill by itself is given it no more, or anew
  const forOthers = await switchedFor(home, own, box, "others");
  if (forOthers === "on") await switchBox(home, own, box, "others", false);
  await moveHeld(now, then);
  if (forOthers === "on") await switchBox(home, own, box, "others", true);
}

async function switchConnector(folder: string, name: string, on: boolean): Promise<void> {
  const [here, there] = on
    ? [at(folder, OFF, SERVERS), at(folder, SERVERS)]
    : [at(folder, SERVERS), at(folder, OFF, SERVERS)];
  const [now, then] = [serversIn(await jsonOf(here)), serversIn(await jsonOf(there))];
  if (!(name in now)) return;
  const { [name]: moved, ...rest } = now;
  await mkdir(path.dirname(there), { recursive: true });
  // first where it goes: whatever happens between the two, it is not lost
  for (const [file, all] of [
    [there, { ...then, [name]: moved }],
    [here, rest],
  ] as const)
    await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, asJson({ mcpServers: all }));
}

/** Out of the home: its shortcuts first, then its folder into the computer's bin, then its line. */
export async function throwOut(
  home: string,
  own: string,
  box: string,
  toBin: (full: string) => Promise<void>,
): Promise<void> {
  const folder = await boxAt(home, box);
  for (const { id } of SKILL_AIS) await switchBox(home, own, box, id, false);
  await toBin(folder);
  await writeList(home, (all) => {
    delete all[box];
  });
}

/** Clears away what an earlier start left half made. */
export async function clearComing(home: string): Promise<void> {
  const room = at(home, BORROWED);
  for (const name of await readdir(room).catch((): string[] => []))
    if (/^\.[0-9a-f]{8}\.myux-coming$/.test(name))
      await rm(at(room, name), { recursive: true, force: true });
}
