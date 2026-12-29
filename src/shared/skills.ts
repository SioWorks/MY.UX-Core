// WHAT AN AI KNOWS AND CAN beside its rules: skills — a folder each, with a `SKILL.md` that says when
// it is for and how it goes; plugs, through which it uses other programs (MCP); and plugins, boxes that
// bring both. The person's own skills lie in the home, in the open. The names, for the engine and the
// window alike.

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
  /** When it is for: all an AI sees of it at the start. */
  line: string;
  /** How many words that is, and how many the text under it, read when it opens. */
  lineWords: number;
  words: number;
  /** How it goes: its steps, or the headings of its text. */
  steps: string[];
  /** Files its text names that do not lie beside it, and the programs it has the AI call. */
  names: string[];
  programs: string[];
  /** The plugs it says it can use, by name; those in one list are the same to it: any one of them will do. */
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
};

/**
 * Whether a plug is set up: nothing is missing, as far as is known; or something is — a sign-in, an
 * address; or nobody says, null.
 */
export type SetUp = boolean | null;

/** A plug a plugin brings; `through`: the connector of the account that leads to the same place. */
export type SetPlug = { name: string; setUp: SetUp; through: string | null };

/** Skills that come together: with a plugin, or with the Claude app. */
export type SkillSet = {
  id: string;
  name: string;
  /** Where it is switched: on this computer, or in the person's Claude account. */
  where: "computer" | "account";
  /** A plugin's box, or the app's own. */
  kind: "plugin" | "app";
  enabled: boolean;
  skills: Skill[];
  plugs: SetPlug[];
  /** How many programs it runs by itself, without being asked. */
  runs: number;
};

/** A plug by itself: a connector of the account, or a server set up on this computer. */
export type Plug = { name: string; where: "computer" | "account"; net: boolean; setUp: SetUp };

export type Toolbox = {
  mine: MySkill[];
  sets: SkillSet[];
  plugs: Plug[];
  /** The AIs that are on this computer. */
  here: SkillAi[];
  /** When the Claude app last noted what is in the account; null where it noted nothing. It does so now and then, not at once. */
  noted: number | null;
  /** Whether Claude's own program is here: without it, no plugin can be switched from MY.UX. */
  program: boolean;
};

/** What of the skills' room the home holds; `told` is the window's to say. */
export type SkillsRoom = { folder: boolean };

/** Which skill a sentence would open: one of the person's own by its folder, one of a set, or none. */
export type Opened = { set: string | null; name: string } | null;
