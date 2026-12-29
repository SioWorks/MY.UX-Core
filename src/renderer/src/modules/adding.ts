import type { BrainModule, Refusal } from "@myux/kit";
import { BESIDE_GITHUB, GITHUB_LINE, type GitHubRoom, tellsOfGitHub } from "../../../shared/github";
import { withItem, withLine, withoutImport } from "../../../shared/lines";
import { relativeImport } from "../../../shared/links";
import { BESIDE_SKILLS, SKILLS_LINE, tellsOfSkills } from "../../../shared/skills";
import { myux } from "../myux";

// ADDING A MODULE to a home, and taking it out: first one that brings a brain, last one with a
// room of its own.
//
// ONE THAT BRINGS A BRAIN. What is written into the home is what
// the modules page shows before: a brain, the module's rules at its top, and one line in
// AGENTS.md — or in CLAUDE.md, where that is all there is — that brings the rules to an AI. A
// brain that holds the rules already is taken as it is, and nothing is written twice or over.
// Taken out, the line goes; the brain and every note in it stay.

/** How a home stands to a module: the rules it holds already, and whether an AI is brought to them. */
export type Standing = { rules: string | null; line: boolean };

const isRules = (path: string, name: string) => {
  const [top, , file, ...more] = path.split("/");
  return top === "brains" && file === name && !more.length;
};

export async function standingOf(module: BrainModule): Promise<Standing> {
  const [all, foundation] = await Promise.all([myux.notes.all(), myux.notes.foundation()]);
  const rules = all.ok ? (all.value.find((p) => isRules(p, module.rules.name)) ?? null) : null;
  const read = foundation.ok ? foundation.value : [];
  return { rules, line: rules !== null && read.some((f) => f.path === rules && f.there) };
}

/** Where the foundation still asks for the module's rules though they are not there any more: their brain was deleted. */
async function lostRules(module: BrainModule): Promise<string[]> {
  const files = await myux.notes.foundation();
  if (!files.ok) return [];
  return files.value
    .filter((f) => !f.there && isRules(f.path, module.rules.name))
    .map((f) => f.path);
}

const lineFor = (module: BrainModule, file: string, rules: string) =>
  module.line(`@${relativeImport(file, rules)}`);

type Done<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

/** Changes one file of the foundation; read again once when it changed in between. */
async function change(
  file: string,
  how: (text: string) => string,
  why: string,
): Promise<Done<null>> {
  for (let tries = 0; ; tries++) {
    const read = await myux.notes.read(file);
    if (!read.ok) return read;
    const next = how(read.value.text);
    if (next === read.value.text) return { ok: true, value: null };
    const saved = await myux.notes.save(file, next, read.value.version, why);
    if (saved.ok) return { ok: true, value: null };
    if (saved.reason !== "changed" || tries) return saved;
  }
}

/** The file every AI reads first in this home, or null while it has none. */
async function firstRead(): Promise<string | null> {
  const files = await myux.notes.foundation();
  const there = files.ok ? files.value.filter((f) => f.there).map((f) => f.path) : [];
  return ["AGENTS.md", "CLAUDE.md"].find((f) => there.includes(f)) ?? null;
}

/** The same file, AGENTS.md made where there is none. */
async function firstReadOrMade(why: string): Promise<Done<string>> {
  const file = await firstRead();
  if (file) return { ok: true, value: file };
  const made = await myux.notes.makeFoundation(why);
  return made.ok ? { ok: true, value: "AGENTS.md" } : made;
}

/** Writes the module into the home, into a brain of this name; answers with where its rules stand. `name` is the part's, for the marks on what is written. */
export async function writeModule(
  module: BrainModule,
  name: string,
  brain: string,
): Promise<Done<string>> {
  const why = `${name} added`;
  let { rules } = await standingOf(module);
  const lost = rules ? [] : await lostRules(module);
  if (!rules) {
    const brains = await myux.brains.list();
    if (!brains.ok) return brains;
    if (!brains.value.includes(brain)) {
      const made = await myux.brains.make(brain);
      if (!made.ok) return made;
    }
    rules = `brains/${brain}/${module.rules.name}`;
    const saved = await myux.notes.save(rules, module.rules.text, null, why);
    if (!saved.ok && saved.reason !== "exists") return saved;
  }
  if ((await standingOf(module)).line) return { ok: true, value: rules };
  const first = await firstReadOrMade(why);
  if (!first.ok) return first;
  const into = first.value;
  const line = lineFor(module, into, rules);
  const changed = await change(
    into,
    (text) =>
      withLine(
        lost.reduce((left, path) => withoutImport(left, into, path), text),
        line,
      ),
    why,
  );
  return changed.ok ? { ok: true, value: rules } : changed;
}

/** Takes the module's line out of the foundation, found by the rules it brings in, whatever its words are by now; its brain and its notes stay. */
export async function unwriteModule(module: BrainModule, name: string): Promise<Done<null>> {
  const { rules, line } = await standingOf(module);
  if (!rules || !line) return { ok: true, value: null };
  for (const file of ["AGENTS.md", "CLAUDE.md"]) {
    const changed = await change(
      file,
      (text) => withoutImport(text, file, rules),
      `${name} taken out`,
    );
    if (!changed.ok && changed.reason !== "missing") return changed;
  }
  return { ok: true, value: null };
}

// ONE WITH A ROOM, the repositories': the engine makes the folder, the list and the line for git, and
// one line in the same file as above tells an AI what the folder is. An AI that starts in the home
// would take a repository's changes for the home's own otherwise. Taken out, all of it stays, for the
// folder does.

/** What of the room the home holds; `told`: whether an AI is told of the folder. */
export type RoomStanding = GitHubRoom & { told: boolean };

export async function roomStanding(): Promise<RoomStanding> {
  const [room, file] = await Promise.all([myux.github.room(), firstRead()]);
  const first = file ? await myux.notes.read(file) : null;
  return {
    // one that cannot be read counts as not there: making it says why
    ...(room.ok ? room.value : { folder: false, list: false, apart: null }),
    told: first?.ok ? tellsOfGitHub(first.value.text) : false,
  };
}

/** Tells an AI of a folder of the home, in the list that says what lies where; told in the person's own words, it is told. */
async function tell(
  name: string,
  tellsOfIt: (text: string) => boolean,
  line: string,
  beside: string,
): Promise<Done<null>> {
  const why = `${name} added`;
  const file = await firstReadOrMade(why);
  if (!file.ok) return file;
  return change(file.value, (text) => (tellsOfIt(text) ? text : withItem(text, line, beside)), why);
}

/** Makes what is missing of the room, the line too; `name` is the part's, for the mark on it. */
export async function writeRoom(name: string): Promise<Done<null>> {
  const made = await myux.github.makeRoom();
  return made.ok ? tell(name, tellsOfGitHub, GITHUB_LINE, BESIDE_GITHUB) : made;
}

/** What of the skills' room the home holds: their folder, and the line that tells an AI of it. */
export type SkillsStanding = { folder: boolean; told: boolean };

export async function skillsStanding(): Promise<SkillsStanding> {
  const [room, file] = await Promise.all([myux.skills.room(), firstRead()]);
  const first = file ? await myux.notes.read(file) : null;
  return {
    folder: room.ok && room.value.folder,
    told: first?.ok ? tellsOfSkills(first.value.text) : false,
  };
}

export async function writeSkillsRoom(name: string): Promise<Done<null>> {
  const made = await myux.skills.makeRoom();
  return made.ok ? tell(name, tellsOfSkills, SKILLS_LINE, BESIDE_SKILLS) : made;
}
