import {
  CARE,
  type FoundationFile,
  isOffAt,
  type MySkill,
  type PartNotes,
  type PartSkills,
  type SharedLook,
  type Skill,
  type SkillAi,
  type SkillSet,
  shareLook,
  type Toolbox,
  usePart,
  useShared,
} from "@myux/kit";

// THE TOOLBOX AS IT STANDS: one look at the skills, the connectors, the plugins and the rules, shared by
// the page, the menu and the piece on the deck. It follows the home; what lies outside it nobody
// tells MY.UX, so it asks every few seconds whether something there changed, and looks again when the
// person comes back to the window.

export type Known = Toolbox & { rules: FoundationFile[] };
type Look = SharedLook<Known> & { again(): void; anew(): Promise<Toolbox | null> };

/** How often what lies outside the home is asked whether it changed, while anything shows it. */
const ASKED_MS = 4000;

const looks = new WeakMap<PartSkills, Look>();

function lookOf(skills: PartSkills, notes: PartNotes | undefined): Look {
  const there = looks.get(skills);
  if (there) return there;
  let again = () => {};
  /** The files of the rules, as last read: of all the brains hold, only a change in one of these is of interest here. */
  let read = new Set<string>();
  const shared = shareLook<Known>(
    async () => {
      const [box, rules] = await Promise.all([skills.look(), notes?.foundation()]);
      if (rules?.ok) read = new Set(rules.value.map((f) => f.path));
      return box.ok
        ? { ...box.value, rules: rules?.ok ? rules.value.filter((f) => f.there) : [] }
        : null;
    },
    (look) => {
      again = look;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const stop = notes?.onChange(({ path }) => {
        const isCare = path.startsWith(`${CARE}/`);
        if (path.startsWith("brains/") && !isCare && !read.has(path)) return;
        clearTimeout(timer);
        timer = setTimeout(look, 250);
      });
      // nobody tells MY.UX of what lies outside the home: it asks for its mark, and looks once that is another
      let mark: string | null = null;
      const ask = async () => {
        if (document.hidden) return;
        const now = await skills.mark().catch(() => mark);
        if (mark !== null && now !== mark) look();
        mark = now;
      };
      void ask();
      const asking = setInterval(ask, ASKED_MS);
      window.addEventListener("focus", look);
      document.addEventListener("visibilitychange", ask);
      return () => {
        stop?.();
        clearTimeout(timer);
        clearInterval(asking);
        window.removeEventListener("focus", look);
        document.removeEventListener("visibilitychange", ask);
      };
    },
  );
  const look = {
    ...shared,
    again: () => again(),
    async anew() {
      const now = await skills.look(true);
      again();
      return now.ok ? now.value : null;
    },
  };
  looks.set(skills, look);
  return look;
}

/** The toolbox, null until first looked at; `again` once something was switched or made, `anew` for all that lies outside the home as well. */
export function useToolbox(): {
  box: Known | null;
  again: () => void;
  anew: () => Promise<Toolbox | null>;
} {
  const { skills, notes } = usePart();
  const look = skills ? lookOf(skills, notes) : null;
  return {
    box: useShared<Known>(look),
    again: () => look?.again(),
    anew: async () => (await look?.anew()) ?? null,
  };
}

/** The kinds a thing in here is of, and the page's first layer. */
export type Kind = "rules" | "skills" | "connectors" | "plugins";

/** Where a connector comes from: this computer, the account, or a plugin, by its number. */
export type From = string;

/** What is looked at: a kind; one thing of it; or a new skill. */
export type Shown =
  | { of: "kind"; kind: Kind }
  | { of: "rule"; path: string }
  | { of: "skill"; set: string | null; name: string }
  | { of: "connector"; from: From; name: string }
  | { of: "plugin"; id: string }
  | { of: "new" }
  /** One to be added, of one of the kinds: by its link, or found by a word. */
  | { of: "add"; kind: Kind }
  /** One on the list of those that are wanted, by its link. */
  | { of: "waiting"; link: string }
  /** What is new in one that is held, by its folder in `borrowed/`. */
  | { of: "news"; box: string; kind: Kind };

const KIND_OF: Record<Exclude<Shown["of"], "kind" | "add" | "news">, Kind> = {
  rule: "rules",
  skill: "skills",
  connector: "connectors",
  plugin: "plugins",
  new: "skills",
  waiting: "skills",
};
export const kindOf = (shown: Shown): Kind =>
  shown.of === "kind" || shown.of === "add" || shown.of === "news" ? shown.kind : KIND_OF[shown.of];

/** The same as one word, for the menu and the deck to ask for a place in the page: "skill::water-the-beds". */
export function placeOf(shown: Shown): string {
  switch (shown.of) {
    case "kind":
    case "add":
      return `${shown.of}:${shown.kind}`;
    case "rule":
      return `rule:${shown.path}`;
    case "skill":
      return `skill:${shown.set ?? ""}:${shown.name}`;
    case "connector":
      return `connector:${shown.from}:${shown.name}`;
    case "plugin":
      return `plugin:${shown.id}`;
    case "waiting":
      return `waiting:${shown.link}`;
    case "news":
      return `news:${shown.kind}:${shown.box}`;
    case "new":
      return "new";
  }
}
export function shownAt(place: string): Shown | null {
  const [of, ...rest] = place.split(":");
  const [first = "", ...last] = rest;
  switch (of) {
    case "kind":
    case "add":
      return KINDS.includes(first as Kind) ? { of, kind: first as Kind } : null;
    case "rule":
      return { of, path: rest.join(":") };
    case "skill":
      return { of, set: first || null, name: last.join(":") };
    case "connector":
      return { of, from: first, name: last.join(":") };
    case "plugin":
      return { of, id: rest.join(":") };
    case "waiting":
      return { of, link: rest.join(":") };
    case "news":
      return KINDS.includes(first as Kind)
        ? { of, kind: first as Kind, box: last.join(":") }
        : null;
    case "new":
      return { of };
    default:
      return null;
  }
}
export const KINDS: readonly Kind[] = ["rules", "skills", "connectors", "plugins"];

/** Skills that lie in one place: the person's own, or what came together. */
export type Shelf = { id: string; name: string; set: SkillSet | null; skills: Skill[] };
export const MINE = "mine";
export const shelvesOf = (box: Toolbox): Shelf[] => [
  { id: MINE, name: "Mine", set: null, skills: box.mine },
  ...box.sets.map((set) => ({ id: set.id, name: set.name, set, skills: set.skills })),
];
/** A shelf's place in the page: its plugin, else its first skill. */
export function shownOf(shelf: Shelf): Shown {
  const [first] = shelf.skills;
  if (shelf.set?.kind === "plugin") return { of: "plugin", id: shelf.set.id };
  return shelf.set && first
    ? { of: "skill", set: shelf.set.id, name: first.name }
    : { of: "kind", kind: "skills" };
}

/** Whether a connector is set up; or nobody says. */
export type State = "ready" | "missing" | "unknown";
export const stateOf = (setUp: boolean | null): State =>
  setUp === null ? "unknown" : setUp ? "ready" : "missing";

/** A connector, wherever it comes from. */
export type Reach = { from: From; name: string; state: State; can: number | null };

/** The connectors by where they come from: the account's, this computer's, then each plugin's. */
export function connectorsOf(box: Toolbox): { from: From; name: string; its: Reach[] }[] {
  const loose = (where: "account" | "computer", name: string) => ({
    from: where,
    name,
    its: box.connectors
      .filter((c) => c.where === where)
      .map((c): Reach => ({ from: where, name: c.name, state: stateOf(c.setUp), can: c.can })),
  });
  return [
    loose("account", "In my Claude account"),
    loose("computer", "On this computer"),
    ...box.sets.map((set) => ({ from: set.id, name: set.name, its: broughtBy(set) })),
  ].filter(({ its }) => its.length > 0);
}
export const broughtBy = (set: SkillSet): Reach[] =>
  set.connectors
    .filter((c) => !c.off)
    .map((c) => ({
      from: set.id,
      name: c.name,
      state: stateOf(c.setUp),
      can: null,
    }));

/** The connectors one skill says it can use: groups of which any one will do. */
export function reachOf(box: Toolbox, set: SkillSet | null, skill: Skill): Reach[][] {
  const known = set ? broughtBy(set) : connectorsOf(box).flatMap(({ its }) => its);
  return skill.wants
    .map((group) => group.flatMap((name) => known.find((c) => c.name === name) ?? []))
    .filter((group) => group.length > 0);
}

/** Those in which something is new. */
export const newIn = (box: Toolbox) => box.sets.filter((s) => s.held?.news);

/** What was taken from GitHub, and what Claude has from elsewhere. */
export const isBorrowed = (set: SkillSet) => set.held !== undefined;
export const pluginsOf = (box: Toolbox) => box.sets.filter((s) => s.kind === "plugin");
export const ruleName = (path: string) => (path.split("/").pop() ?? path).replace(/\.md$/i, "");

export const mineOf = (box: Toolbox, folder: string) => box.mine.find((s) => s.folder === folder);
export const setOf = (box: Toolbox, id: string | null) => box.sets.find((s) => s.id === id);

/** A skill that is looked at: the set it came with, if any, and whether an AI has it now. */
export function findSkill(box: Toolbox, set: string | null, name: string) {
  if (set === null) {
    const own = mineOf(box, name);
    return own ? { skill: own as Skill, set: null, own, on: isOn(own) } : null;
  }
  const its = setOf(box, set);
  const skill = its?.skills.find((s) => s.name === name);
  return skill && its ? { skill, set: its, own: null, on: isKnown({ set: its }, skill) } : null;
}
export type Found = NonNullable<ReturnType<typeof findSkill>>;

/** Whether an AI has this skill now: one's own for any of them, a plugin's with its plugin, where it is not switched off in it. */
export const isKnown = ({ set }: Pick<Shelf, "set">, skill: Skill) =>
  set ? set.enabled && !isOffAt(skill.at) : isOn(skill as MySkill);
/** Whether a skill of the person's own is switched on for any AI. */
export const isOn = (skill: MySkill) => Object.values(skill.on).includes("on");

/** Whether an AI is given what came together: a borrowed one by its own switch for each, a loose one where it lies, all else is Claude's. */
export const isFor = ({ held, loose, enabled }: SkillSet, ai: SkillAi) =>
  held ? held.on[ai] === "on" : enabled && (loose ?? "claude") === ai;
/** Whose start is counted: Claude's, or that of the others where they alone are on this computer. */
export const readerOf = ({ here }: Pick<Toolbox, "here">): SkillAi =>
  here.includes("others") && !here.includes("claude") ? "others" : "claude";
/** How many words of skills' lines an AI reads at the start of every session: its own, and those that came with something. */
export const linesFor = (box: Toolbox, ai: SkillAi) =>
  wordsOf(box.mine.filter((s) => s.on[ai] === "on")) +
  box.sets.filter((s) => isFor(s, ai)).reduce((n, set) => n + wordsOf(onIn(set)), 0);
/** The skills of a plugin that are not switched off in it; and its commands and helpers, whose lines Claude reads at every start too. */
export const onIn = (set: SkillSet) => set.skills.filter((s) => !isOffAt(s.at));
export const textsIn = (set: SkillSet) =>
  [...set.commands, ...set.helpers].filter((b) => !isOffAt(b.file));
export const wordsOf = (all: readonly { lineWords: number }[]) =>
  all.reduce((n, one) => n + one.lineWords, 0);

export const figure = (n: number) => n.toLocaleString();
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${figure(n)} ${n === 1 ? one : many}`;

/** Sentences to try: those the person wrote down in their skills' lines, between quotation marks. */
export function sentences(box: Toolbox, most = 3): string[] {
  const said = box.mine.map((s) =>
    [...s.line.matchAll(/["“”]([^"“”]{4,48})["“”]/g)].map((m) => m[1] ?? ""),
  );
  const turns = Math.max(0, ...said.map((s) => s.length));
  // one from each skill in turn, so that no single one takes the room
  const all = Array.from({ length: turns }, (_, i) => said.flatMap((s) => s[i] ?? [])).flat();
  return [...new Set(all)].slice(0, most);
}
