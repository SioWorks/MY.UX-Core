import {
  type FoundationFile,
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

// THE TOOLBOX AS IT STANDS: one look at the skills, the plugs, the plugins and the rules, shared by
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
        if (path.startsWith("brains/") && !read.has(path)) return;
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

/** What is looked at: one skill; a shelf, all that lies in one place or came in one plugin; or a new skill. Nothing: the whole. */
export type Shown =
  { of: "skill"; set: string | null; name: string } | { of: "shelf"; id: string } | { of: "new" };

/** The same as one word, for the menu and the deck to ask for a place in the page: "skill::water-the-beds". */
export const placeOf = (shown: Shown) =>
  shown.of === "skill"
    ? `skill:${shown.set ?? ""}:${shown.name}`
    : shown.of === "shelf"
      ? `shelf:${shown.id}`
      : shown.of;
export function shownAt(place: string): Shown | null {
  const [of, ...rest] = place.split(":");
  if (of === "skill") return { of, set: rest[0] || null, name: rest.slice(1).join(":") };
  if (of === "shelf") return { of, id: rest.join(":") };
  return of === "new" ? { of } : null;
}

/** A thing in the lane of the plugs: a plug, set up or not, or nobody says; or a program called without one. */
export type Socket = { name: string; state: "ready" | "missing" | "unknown" | "program" };
const socketOf = ({ name, setUp }: { name: string; setUp: boolean | null }): Socket => ({
  name,
  state: setUp === null ? "unknown" : setUp ? "ready" : "missing",
});
const programsOf = (skills: readonly Skill[]): Socket[] =>
  [...new Set(skills.flatMap((s) => s.programs))].map((name) => ({ name, state: "program" }));

/** One row of the page: where its things lie, and what they are. */
export type Shelf = {
  id: string;
  place: "In my home" | "On this computer" | "In my Claude account";
  name: string;
  /** What came together, where it did — a plugin, the app's own; the rest lies there loose. */
  set: SkillSet | null;
  skills: Skill[];
  sockets: Socket[];
};
/** The shelves that are no plugin: the person's own skills, the plugs of this computer, those of the account. */
export const [MINE, HERE, THERE] = ["mine", "computer", "account"] as const;

/** The person's own, then what is on this computer, then the account's; on each the loose plugs beside the plugins. */
export function shelvesOf(box: Toolbox): Shelf[] {
  const sets = (where: SkillSet["where"], place: Shelf["place"]): Shelf[] =>
    box.sets
      .filter((s) => s.where === where)
      .map((set) => ({
        id: set.id,
        place,
        name: set.name,
        set,
        skills: set.skills,
        sockets: set.plugs.map(socketOf),
      }));
  const loose = (id: SkillSet["where"], place: Shelf["place"], name: string): Shelf[] => {
    // one that a plugin's plug leads to as well stands first, right under it
    const led = new Set(box.sets.flatMap((s) => s.plugs.map((p) => p.through)));
    const sockets = box.plugs
      .filter((p) => p.where === id)
      .sort((a, b) => Number(led.has(b.name)) - Number(led.has(a.name)))
      .map(socketOf);
    return sockets.length ? [{ id, place, name, set: null, skills: [], sockets }] : [];
  };
  const mine = { id: MINE, name: "Mine", set: null, skills: box.mine };
  return [
    { ...mine, place: "In my home", sockets: programsOf(box.mine) },
    ...loose(HERE, "On this computer", "Plugs"),
    ...sets(HERE, "On this computer"),
    ...sets(THERE, "In my Claude account"),
    ...loose(THERE, "In my Claude account", "Connectors"),
  ];
}

/** What one skill can reach: groups of plugs of which any one will do, then the programs it calls. */
export function reachOf(box: Toolbox, shelf: Shelf, skill: Skill): Socket[][] {
  const known = shelf.set ? shelf.sockets : box.plugs.map(socketOf);
  const plugs = skill.wants.map((group) =>
    group.map((name) => known.find((s) => s.name === name) ?? { name, state: "unknown" as const }),
  );
  return [...plugs, ...programsOf([skill]).map((one) => [one])];
}

export const mineOf = (box: Toolbox, folder: string) => box.mine.find((s) => s.folder === folder);
export const setOf = (box: Toolbox, id: string | null) => box.sets.find((s) => s.id === id);

/** Whether an AI has this skill now: one's own for any of them, a plugin's with its plugin. */
export const isKnown = (shelf: Shelf, skill: Skill) =>
  shelf.set ? shelf.set.enabled : isOn(skill as MySkill);
/** Whether a skill of the person's own is switched on for any AI. */
export const isOn = (skill: MySkill) => Object.values(skill.on).includes("on");

/** How many words of lines an AI reads at the start of every session: its own skills', and, for Claude, those that came with something. */
export const linesFor = (box: Toolbox, ai: SkillAi) =>
  wordsOf(box.mine.filter((s) => s.on[ai] === "on")) +
  (ai === "claude" ? box.sets.filter((s) => s.enabled) : []).reduce(
    (n, set) => n + wordsOf(set.skills),
    0,
  );
export const wordsOf = (skills: readonly Skill[]) => skills.reduce((n, s) => n + s.lineWords, 0);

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

/** A file a skill uses: one beside it, a folder of them, or one it names. */
export type Used = { kind: "file" | "run"; name: string; how: string };

/** Files in a folder of their own stand as that folder once they are more than this. */
const APART = 2;

export function usedBy(skill: Skill): Used[] {
  const folders = new Map<string, typeof skill.beside>();
  const alone: Used[] = [];
  for (const file of skill.beside) {
    const folder = file.path.includes("/") ? (file.path.split("/")[0] ?? "") : "";
    if (folder) folders.set(folder, [...(folders.get(folder) ?? []), file]);
    else alone.push(asUsed(file));
  }
  const beside = [...folders].flatMap(([folder, files]): Used[] => {
    if (files.length <= APART) return files.map(asUsed);
    const helpers = files.filter((f) => f.helper).length;
    return [
      {
        kind: helpers === files.length ? "run" : "file",
        name: `${folder}/`,
        how: `${helpers === files.length ? plural(helpers, "helper") : plural(files.length, "file")} beside it`,
      },
    ];
  });
  return [
    ...alone,
    ...beside,
    ...skill.names.map((name): Used => ({ kind: "file", name, how: "named in its text" })),
  ];
}
const asUsed = (file: Skill["beside"][number]): Used => ({
  kind: file.helper ? "run" : "file",
  name: file.path.split("/").pop() ?? file.path,
  how: file.helper ? "a helper beside it" : "beside it",
});
