import {
  lstat,
  mkdir,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  isSkillName,
  LINE_LIMIT,
  type MySkill,
  SKILL_AIS,
  SKILL_FILE,
  SKILLS,
  type SkillAi,
  type SkillsRoom,
  type Switched,
} from "../../shared/skills";
import { clashes, isSafeName, Refused, within } from "../disk/guard";
import { type Around, readSkill } from "./skill";

// THE PERSON'S OWN SKILLS: in the home, in the open. Each AI looks for skills in a hidden folder of
// its own; there a skill is switched on by a shortcut that leads to its folder in the home, and off by
// taking that shortcut away. Nothing else in those places is ever touched, and no skill is copied.

const missing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === "ENOENT";
const at = (full: string) =>
  lstat(full).catch((error) => {
    if (missing(error)) return null;
    throw error;
  });

/** The place an AI looks in, or what is called so in it; `own` is the person's own folder on this computer. */
export const placeOf = (own: string, ai: SkillAi, name = "") => {
  const place = SKILL_AIS.find((a) => a.id === ai)?.place ?? "";
  return path.join(own, ...place.split("/"), name);
};

/** Whether this shortcut leads to that folder of the home. One that leads nowhere any more — the home stood elsewhere once — serves nobody, and is none. */
export async function leads(link: string, to: string): Promise<Switched> {
  const there = await at(link).catch(() => null);
  if (!there) return "off";
  if (!there.isSymbolicLink()) return "taken";
  const [now, wanted] = await Promise.all([link, to].map((p) => realpath(p).catch(() => null)));
  if (now === null) return "off";
  return now === wanted ? "on" : "taken";
}
/** Puts a shortcut to a folder of the home where nothing stands but, at most, one that leads nowhere. */
export async function linkTo(link: string, to: string): Promise<void> {
  await mkdir(path.dirname(link), { recursive: true });
  if (await at(link)) await unlink(link);
  // a junction, on Windows: it needs no rights of their own, as a shortcut to a folder would
  await symlink(await realpath(to), link, process.platform === "win32" ? "junction" : "dir");
}

/** The folders of the home's `skills/`, A to Z. */
async function folders(home: string): Promise<string[]> {
  const entries = await readdir(path.join(home, SKILLS), { withFileTypes: true }).catch(() => []);
  return entries
    .filter((e) => e.isDirectory() && isSafeName(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function mySkills(home: string, own: string, around?: Around): Promise<MySkill[]> {
  const found: MySkill[] = [];
  for (const folder of await folders(home)) {
    const read = await readSkill(path.join(home, SKILLS, folder), around);
    const on = Object.fromEntries(
      await Promise.all(
        SKILL_AIS.map(
          async ({ id }) =>
            [id, await leads(placeOf(own, id, folder), path.join(home, SKILLS, folder))] as const,
        ),
      ),
    ) as MySkill["on"];
    found.push({
      ...(read ?? {
        name: folder,
        at: folder,
        line: "",
        lineWords: 0,
        words: 0,
        names: [],
        programs: [],
        wants: [],
        opened: null,
        beside: [],
      }),
      folder,
      on,
      fault: !read
        ? "unread"
        : !read.line
          ? "no-line"
          : read.name !== folder || !isSkillName(folder)
            ? "name"
            : null,
    });
  }
  return found;
}

/** Switches a skill on or off for an AI. Something else of that name in its place is left alone, and that is said. */
export async function switchSkill(
  home: string,
  own: string,
  folder: string,
  ai: SkillAi,
  on: boolean,
): Promise<void> {
  // one name, and no way further in or out: it is a name in the AI's place too
  if (!isSafeName(folder)) throw new Refused("name");
  const skill = await within(home, `${SKILLS}/${folder}`);
  if (!(await stat(skill).catch(() => null))?.isDirectory()) throw new Refused("missing");
  const link = placeOf(own, ai, folder);
  const now = await leads(link, skill);
  if (now === "taken") throw new Refused("exists");
  if ((now === "on") === on) return;
  await (on ? linkTo(link, skill) : unlink(link));
}

export const skillsRoom = async (home: string): Promise<SkillsRoom> => ({
  folder: Boolean((await stat(path.join(home, SKILLS)).catch(() => null))?.isDirectory()),
});

/** Makes the folder for the skills, where it is not there. */
export async function makeSkillsRoom(home: string): Promise<SkillsRoom> {
  const full = await within(home, SKILLS);
  const there = await at(full);
  if (there && !there.isDirectory()) throw new Refused("exists");
  if (!there) {
    if (clashes(SKILLS, await readdir(home))) throw new Refused("same-name");
    await mkdir(full);
  }
  return skillsRoom(home);
}

/** A line as YAML takes it for a text: as it is, or in quotes where a mark in it would mean something. */
const written = (line: string) =>
  /^[\p{L}\p{N}]/u.test(line) && !/: |\s#|:$/.test(line) ? line : JSON.stringify(line);

/** Makes a skill: its folder, and its text with its name and its line. Never over one that is there. */
export async function makeSkill(home: string, name: string, line: string): Promise<string> {
  const said = line.replace(/\s+/g, " ").trim();
  if (!isSkillName(name) || !isSafeName(name)) throw new Refused("name");
  if (!said || said.length > LINE_LIMIT) throw new Refused("name");
  await makeSkillsRoom(home);
  if (clashes(name, await folders(home))) throw new Refused("same-name");
  const folder = await within(home, `${SKILLS}/${name}`);
  await mkdir(folder).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Refused("exists");
    throw error;
  });
  const title = name.replaceAll("-", " ").replace(/^./, (l) => l.toUpperCase());
  try {
    await writeFile(
      path.join(folder, SKILL_FILE),
      `---\nname: ${name}\ndescription: ${written(said)}\n---\n\n# ${title}\n`,
      { flag: "wx" },
    );
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
  return `${SKILLS}/${name}/${SKILL_FILE}`;
}
