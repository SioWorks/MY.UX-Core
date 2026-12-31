import type { HeldAt, News, Wanted } from "./borrowed";

// WHAT AN AI KNOWS AND CAN beside its rules: skills — a folder each, with a `SKILL.md` that says when
// it is for and how it goes; connectors, through which it uses other programs (MCP); and plugins, boxes
// that bring both and more. The person's own skills lie in the home, in the open. The names, for the
// engine and the window alike.

/** The folder of the home that holds the person's own skills, a folder for each. */
export const SKILLS = "skills";
/** What every skill is read from. */
export const SKILL_FILE = "SKILL.md";

/** What an AI is told of that folder, in the person's own voice: a line of the list in AGENTS.md that says what lies where. */
export const SKILLS_LINE = `- \`${SKILLS}/\` — my skills, a folder for each. Its \`${SKILL_FILE}\` says at the top when it is for: read it whole when a task fits, and only then.`;
/** The line it stands under in that list. */
export const BESIDE_SKILLS = "`parts/`";
/** Whether a file tells an AI of that folder, in whatever words by now. */
export const tellsOfSkills = (text: string) => new RegExp(`\`/?${SKILLS}/\``).test(text);

/** The AIs a skill is switched on for, by where they look: Codex and Gemini look in the same place. */
export type SkillAi = "claude" | "others";
export const SKILL_AIS: readonly { id: SkillAi; name: string; place: string }[] = [
  { id: "claude", name: "Claude", place: ".claude/skills" },
  { id: "others", name: "Codex and Gemini", place: ".agents/skills" },
];
export const isSkillAi = (id: unknown): id is SkillAi => SKILL_AIS.some((a) => a.id === id);

/** The most of a skill's line an AI is shown at the start, in letters. */
export const LINE_LIMIT = 1024;
/** A name the common form of skills allows. */
export const isSkillName = (name: string) =>
  name.length <= 64 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name);
/** The same, out of whatever a person typed: "Release MY.UX" becomes "release-my-ux". */
export const skillNameOf = (typed: string) =>
  typed
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");

/** A file that lies beside a skill's text; a helper is a small program the AI may run. */
export type Beside = { path: string; helper: boolean };

/** A skill as an AI is given it. */
export type Skill = {
  name: string;
  /** Its folder, from where its files are read: from `skills/` for the person's own, else from the folder of what brought it. */
  at: string;
  /** When it is for: all an AI sees of it at the start. */
  line: string;
  /** How many words that is, and how many the text under it, read when it opens. */
  lineWords: number;
  words: number;
  /** Files its text names that do not lie beside it, and the programs it has the AI call. */
  names: string[];
  programs: string[];
  /** The connectors it says it can use, by name; those in one list are the same to it: any one of them will do. */
  wants: string[][];
  beside: Beside[];
  /** How often Claude opened it on this computer, by Claude's own count; null where it keeps none. */
  opened: number | null;
};

/** How a skill stands to an AI: switched on, off, or something else lies there under its name. */
export type Switched = "on" | "off" | "taken";

/** One of the person's own. */
export type MySkill = Skill & {
  /** Its folder in `skills/`. */
  folder: string;
  on: Record<SkillAi, Switched>;
  /** What keeps an AI from it: no line; another name than its folder's, or one the common form does not allow; no text that could be read. */
  fault: "no-line" | "name" | "unread" | null;
  /** The borrowed one it was made from: its folder in `borrowed/`. */
  began?: string;
};

/**
 * Whether a connector is set up: nothing is missing, as far as is known; or something is — a sign-in, an
 * address; or nobody says, null.
 */
export type SetUp = boolean | null;

/** A connector a plugin brings; `through`: the one of the account that leads to the same place. */
export type SetConnector = {
  name: string;
  setUp: SetUp;
  through: string | null;
  /** What it starts on this computer, as the person would type it; null for one on the net. Told only of what is looked at on GitHub. */
  calls: string | null;
  /** Taken from GitHub, and switched off in its borrowed folder. */
  off?: true;
};

/** What a plugin brings beside skills and connectors: a command the person calls by its name, or a helper an AI hands work to. */
export type Brought = {
  name: string;
  line: string;
  /** How many words its line has, read at every start, and how many the text under it. */
  lineWords: number;
  words: number;
  file: string;
};

/** A program a plugin has run by itself: at which moment, for what alone where it says so, and its file where it lies in the plugin. */
export type Run = { event: string; only: string; calls: string; file: string | null };

/** Skills that come together: with a plugin, or with the Claude app. */
export type SkillSet = {
  id: string;
  name: string;
  /** The name an AI knows it by: "frontend-design". */
  called: string;
  /** Where it is switched: in the home, where it was taken from GitHub; on this computer; or in the person's Claude account. */
  where: "home" | "computer" | "account";
  /** A plugin's box, the app's own, or skills that lie loose in an AI's own folder. */
  kind: "plugin" | "app" | "loose";
  enabled: boolean;
  version: string | null;
  skills: Skill[];
  connectors: SetConnector[];
  commands: Brought[];
  helpers: Brought[];
  /** What it runs by itself, without being asked. */
  runs: Run[];
  /** What it says of itself: its README, its licence. */
  about: string[];
  /** Given for one that was taken from GitHub: where from, for which AI it is on, the note on it, and what is new. */
  held?: HeldAt & { on: Record<SkillAi, Switched>; note: string | null; news: News | null };
  /** Given for loose ones: in whose folder they lie. */
  loose?: SkillAi;
};

/** A connector by itself: one of the account, or one set up on this computer. */
export type Connector = {
  name: string;
  where: "computer" | "account";
  net: boolean;
  setUp: SetUp;
  /** How many things it can do; null where nobody noted it. */
  can: number | null;
};

/** One thing a connector can do; `looks`: it changes nothing; null where it does not say. */
export type Ability = { name: string; line: string; looks: boolean | null };

/** A file read to be shown, and how many letters of a very long one were left out. */
export type Reading = { text: string; cut: number };

export type Toolbox = {
  mine: MySkill[];
  sets: SkillSet[];
  /** Those the person or their AI put on the list, and that are not here yet. */
  wanted: Wanted[];
  connectors: Connector[];
  /** The AIs that are on this computer. */
  here: SkillAi[];
  /** When the Claude app last noted what is in the account; null where it noted nothing. It does so now and then, not at once. */
  noted: number | null;
  /** Whether Claude's own program is here: without it, no plugin can be switched from MY.UX. */
  program: boolean;
};

/** Every file of a plugin, or of what came together, that is shown: none other is read. */
export const filesOf = (set: SkillSet): string[] => [
  ...set.about,
  ...set.runs.flatMap((r) => r.file ?? []),
  ...[...set.commands, ...set.helpers].map((b) => b.file),
  ...set.skills.flatMap((s) =>
    [SKILL_FILE, ...s.beside.map((b) => b.path)].map((f) => fileAt(s, f)),
  ),
];
/** A file of a skill, from where its files are read. */
export const fileAt = (skill: Pick<Skill, "at">, file: string) => `${skill.at}/${file}`;

/** What of the skills' room the home holds; `told` is the window's to say. */
export type SkillsRoom = { folder: boolean };

/** Which skill a sentence would open: one of the person's own by its folder, one of a set, or none. */
export type Opened = { set: string | null; name: string } | null;
