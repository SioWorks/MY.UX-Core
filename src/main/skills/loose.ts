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
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { isOffAt } from "../../shared/borrowed";
import {
  isSkillName,
  SKILL_AIS,
  SKILL_FILE,
  SKILLS,
  type SkillAi,
  skillNameOf,
} from "../../shared/skills";
import { clashes, isSafeName, Refused, within } from "../disk/guard";
import { moveHeld } from "../disk/swap";
import { noteBegun, switchBox, switchPart } from "./borrowed";
import { type Minded, type Placed, wantsIn } from "./computer";
import { licenceOf } from "./fetched";
import { makeSkillsRoom, placeOf, switchSkill } from "./mine";
import { frontOf, MOST_FILES, skillsIn } from "./skill";

// INTO ONE'S OWN SKILLS: one that lies loose in an AI's own folder, put there by an AI, by another program
// or by hand, is brought home; and one that was borrowed is copied and made one's own. Either way it lies in
// `skills/` from then on, in the open, and the AI is led to it by a shortcut.

/** The skills that lie in an AI's folder themselves, as no shortcut. */
export async function looseSets(own: string, { opened }: Minded, known: readonly string[]) {
  const sets = await Promise.all(
    SKILL_AIS.map(async ({ id, name }): Promise<Placed | null> => {
      const folder = placeOf(own, id);
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      const real = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
      if (!real.size) return null;
      const skills = await skillsIn(folder, {
        wants: (text) => wantsIn(text, known),
        opened: (called) => opened?.(called) ?? null,
      });
      // called by its folder: two copies of one bear the same name inside
      const its = skills.filter((s) => real.has(s.at)).map((s) => ({ ...s, name: s.at }));
      if (!its.length) return null;
      return {
        folder,
        // no colon: the window names a place in its page by such numbers, with colons between
        id: `loose/${id}`,
        name: `Loose for ${name}`,
        called: "",
        where: "computer",
        kind: "loose",
        loose: id,
        enabled: true,
        version: null,
        skills: its,
        connectors: [],
        commands: [],
        helpers: [],
        runs: [],
        about: [],
      };
    }),
  );
  return sets.filter((s): s is Placed => s !== null);
}

const MOST_BYTES = 30 * 1024 * 1024;
/** Every file of a folder into another, hidden ones too. What is a shortcut stays behind, for nobody knows where it leads; and git's own store, or the home's git would keep nothing of the folder but a number. */
async function copyWhole(from: string, to: string): Promise<void> {
  let [bytes, files] = [0, 0];
  const walk = async (dir: string, into: string): Promise<void> => {
    await mkdir(into);
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.name === ".git") continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full, path.join(into, e.name));
      else if (e.isFile()) {
        bytes += (await stat(full)).size;
        if (bytes > MOST_BYTES || ++files > MOST_FILES) throw new Refused("too-large");
        await copyFile(full, path.join(into, e.name));
      }
    }
  };
  await walk(from, to);
}

/** Puts a folder among one's own skills, whole or not at all; `then` is done to it before it has its name. */
async function intoSkills(
  home: string,
  name: string,
  from: string,
  then: (folder: string) => Promise<void> = async () => {},
): Promise<string> {
  if (!isSkillName(name) || !isSafeName(name)) throw new Refused("name");
  await makeSkillsRoom(home);
  const room = await within(home, SKILLS);
  const there = await readdir(room);
  if (there.includes(name)) throw new Refused("exists");
  if (clashes(name, there)) throw new Refused("same-name");
  const aside = path.join(room, `.${randomUUID().slice(0, 8)}.myux-coming`);
  try {
    await copyWhole(from, aside);
    await then(aside);
    await moveHeld(aside, path.join(room, name));
  } catch (error) {
    await rm(aside, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    throw error;
  }
  return path.join(room, name);
}

/**
 * Brings a loose skill home: copied whole, then the one that lay there goes into the computer's bin, and a
 * shortcut takes its place, so that the AI has it as before. Shortcuts of other AIs that led to it lead home.
 */
export async function bringHome(
  home: string,
  own: string,
  ai: SkillAi,
  folder: string,
  toBin: (full: string) => Promise<void>,
): Promise<void> {
  if (!isSafeName(folder)) throw new Refused("name");
  const from = path.join(placeOf(own, ai), folder);
  if (!(await lstat(from).catch(() => null))?.isDirectory()) throw new Refused("missing");
  if (!(await stat(path.join(from, SKILL_FILE)).catch(() => null))?.isFile())
    throw new Refused("missing");
  const real = await realpath(from);
  const others: SkillAi[] = [];
  for (const { id } of SKILL_AIS) {
    const link = path.join(placeOf(own, id), folder);
    const isLink = (await lstat(link).catch(() => null))?.isSymbolicLink();
    if (id !== ai && isLink && (await realpath(link).catch(() => null)) === real) others.push(id);
  }
  const to = await intoSkills(home, folder, from);
  try {
    await toBin(from);
  } catch (error) {
    // it stays where it was, and is not there twice
    await rm(to, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    throw error;
  }
  for (const id of others) await unlink(path.join(placeOf(own, id), folder));
  for (const id of [ai, ...others]) await switchSkill(home, own, folder, id, true);
}

/** The skill's name at the front of its text, another one: an AI goes by it, and it has to be its folder's. */
function renamed(text: string, name: string): string {
  const { body } = frontOf(text);
  const front = text.slice(0, text.length - body.length);
  // what stands under the front is the skill's own text, an example of a name in it too
  const its = /^name:.*(?:\r?\n[ \t]+\S.*)*/m;
  return its.test(front)
    ? front.replace(its, `name: ${name}`) + body
    : front.replace(/^(\uFEFF?---[ \t]*(\r?\n))/, `$1name: ${name}$2`) + body;
}

/**
 * Makes a borrowed skill one's own: a copy in `skills/`, under a name of its own, with the licence it came
 * under. The borrowed one is switched off and stays as it was taken, so that what is new in it is still told.
 */
export async function makeOwn(
  home: string,
  own: string,
  set: Placed,
  part: string,
): Promise<string> {
  const { held } = set;
  const skill = set.skills.find((s) => s.at === part);
  if (!held || !skill) throw new Refused("missing");
  const folder = part.split("/").pop() ?? "";
  // with a capital or a line under it in its name, no AI would open one of the person's own
  const name = skillNameOf(`my-${folder}`);
  const from = await within(home, `borrowed/${held.box}/${part}`);
  const { file: licence } = await licenceOf({ folder: set.folder }, "");
  await intoSkills(home, name, from, async (aside) => {
    const text = path.join(aside, SKILL_FILE);
    await writeFile(text, renamed(await readFile(text, "utf8"), name));
    const own = path.join(aside, path.basename(licence ?? ""));
    if (licence && !(await lstat(own).catch(() => null))) await copyFile(licence, own);
  });
  await noteBegun(home, name, held.box);
  const wasOn = SKILL_AIS.filter(({ id }) => held.on[id] === "on" && !isOffAt(part));
  if (!isOffAt(part)) await switchPart(home, own, held.box, part, false);
  const others = [
    ...set.skills.filter((s) => s.at !== part && !isOffAt(s.at)),
    ...[...set.commands, ...set.helpers].filter((b) => !isOffAt(b.file)),
    ...set.connectors.filter((c) => !c.off),
  ];
  // nothing of it is on any more: no AI needs to be led there
  if (!others.length)
    for (const { id } of SKILL_AIS)
      if (held.on[id] === "on") await switchBox(home, own, held.box, id, false);
  for (const { id } of wasOn) await switchSkill(home, own, name, id, true);
  return name;
}
