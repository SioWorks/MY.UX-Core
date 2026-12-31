import type { LookedAt, MySkill, News, Skill, SkillSet } from "@myux/kit";
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { type Known, linesFor, placeOf, type Shown, shownAt } from "../../src/parts/toolbox/box";
import { Before } from "../../src/parts/toolbox/Finding";
import { type Finder, lookedOf } from "../../src/parts/toolbox/find";
import { loadOf } from "../../src/parts/toolbox/Load";
import { newsFacts } from "../../src/parts/toolbox/News";
import { pluginWords, startOf } from "../../src/parts/toolbox/Words";

// THE TOOLBOX'S PAGE, as far as it can be asked without a window: what is counted, for whom, and that the page
// and the piece on the deck say the same; the sentences it builds, for one and for many; a place by its word.

const skill = (name: string, lineWords: number, more: Partial<Skill> = {}): Skill => ({
  name,
  at: `skills/${name}`,
  line: "",
  lineWords,
  words: 0,
  names: [],
  programs: [],
  wants: [],
  beside: [],
  opened: 0,
  ...more,
});
const mine = (name: string, lineWords: number, on: MySkill["on"]): MySkill => ({
  ...skill(name, lineWords, { at: name }),
  folder: name,
  on,
  fault: null,
});
const text = (file: string, lineWords: number) => ({
  name: file.replace(/^.*\/|\.md$/g, ""),
  line: "",
  lineWords,
  words: 0,
  file,
});
const plugin = (more: Partial<SkillSet>): SkillSet => ({
  id: "tools@somewhere",
  name: "Tools",
  called: "tools",
  where: "computer",
  kind: "plugin",
  enabled: true,
  version: null,
  skills: [],
  connectors: [],
  commands: [],
  helpers: [],
  runs: [],
  about: [],
  ...more,
});
const connector = (name: string, calls: string | null = null) => ({
  name,
  setUp: null,
  through: null,
  calls,
});
const heldFor = (on: MySkill["on"], news: News | null = null): SkillSet["held"] => ({
  box: "shed",
  from: "someone/shed",
  path: "",
  commit: "a".repeat(40),
  at: "2027-03-24",
  on,
  note: null,
  news,
});
const toolbox = (more: Partial<Known>): Known => ({
  mine: [],
  sets: [],
  wanted: [],
  connectors: [],
  here: ["claude"],
  noted: null,
  program: true,
  rules: [{ path: "AGENTS.md", inside: true, there: true, words: 100, by: null, depth: 0 }],
  ...more,
});
const news = (more: Partial<News> = {}): News => ({
  box: "shed",
  commit: "b".repeat(40),
  version: null,
  files: [],
  gone: [],
  look: { licence: null, programs: [], hides: [], atOnce: [] },
  ...more,
});
const looked = (set: SkillSet, more: Partial<LookedAt> = {}): LookedAt => ({
  from: "someone/shed",
  path: "",
  commit: "b".repeat(40),
  several: [],
  set,
  licence: { kind: "free", name: "MIT" },
  review: null,
  isBlocked: false,
  hides: [],
  atOnce: [],
  held: null,
  twice: null,
  ...more,
});

/** What of it is read, without the marks around it. */
const read = (drawn: ReactNode) =>
  renderToStaticMarkup(createElement(Fragment, null, drawn))
    .replace(/<[^>]+>/g, "")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ")
    .trim();
const all = (said: readonly ReactNode[]) => said.map(read);
const told = (at: LookedAt) =>
  read(createElement(Before, { box: toolbox({}), looked: at, onPart: () => {} }));

const [ON, OFF] = [
  { claude: "on", others: "off" },
  { claude: "off", others: "on" },
] as const;

describe("the words before the first one", () => {
  const set = plugin({
    skills: [skill("dig", 10), skill("rest", 1000, { at: "off/skills/rest" })],
    commands: [text("commands/rake.md", 3), text("off/commands/mow.md", 1000)],
    helpers: [text("agents/gardener.md", 4)],
  });

  test("the lines of a plugin's commands and helpers count, what is off in it does not; the deck says the same", () => {
    const box = toolbox({ mine: [mine("water", 20, ON)], sets: [set] });
    expect(startOf(box)).toMatchObject({ rules: 100, lines: 30, texts: 7 });
    expect(read(startOf(box).said[0])).toBe(
      "100 of your own rules, 30 that say when to use a skill, 7 that say what your plugins' commands and helpers do.",
    );
    expect(loadOf(box).words).toBe(137);
    expect(all(pluginWords(box, set)).join(" ")).toContain("17 words at every start.");
    // one without a skill is read as well
    const only = plugin({ commands: [text("commands/rake.md", 3)] });
    expect(all(pluginWords(box, only)).join(" ")).toContain("3 words at every start.");
    expect(loadOf(toolbox({ sets: [only] })).words).toBe(103);
  });

  test("only what that AI is given: not what is on for another, nor what lies loose with another", () => {
    const sets = [
      plugin({ ...set, id: "borrowed/shed", where: "home", held: heldFor(OFF) }),
      plugin({ id: "loose/others", kind: "loose", loose: "others", skills: [skill("hoe", 5)] }),
    ];
    const both = toolbox({ mine: [mine("water", 20, OFF)], sets, here: ["claude", "others"] });
    expect(linesFor(both, "claude")).toBe(0);
    expect(startOf(both).texts).toBe(0);
    expect(loadOf(both).words).toBe(100);
    expect(linesFor(both, "others")).toBe(35);
    // where there is no Claude, what the others read is counted; of a plugin they know its skills alone
    const alone = { ...both, here: ["others" as const] };
    expect(startOf(alone)).toMatchObject({ lines: 35, texts: 0 });
    expect(loadOf(alone).words).toBe(135);
  });
});

describe("a sentence for one, and for many", () => {
  test("how many there are, and how many of them were opened or are set up", () => {
    const reach = (name: string, setUp: boolean) =>
      ({ name, where: "computer", net: true, setUp, can: null }) as const;
    const said = (skills: number[], connectors: boolean[]) =>
      all(
        startOf(
          toolbox({
            sets: [plugin({ skills: skills.map((opened, i) => skill(`s${i}`, 1, { opened })) })],
            connectors: connectors.map((on, i) => reach(`c${i}`, on)),
          }),
        ).said,
      ).slice(1);
    expect(said([0], [false])).toEqual([
      "Of 1 skill none was ever opened.",
      "Of 1 connector none is set up.",
    ]);
    expect(said([2, 0, 0], [true, false])).toEqual([
      "Of 3 skills 1 was ever opened.",
      "Of 2 connectors 1 is set up.",
    ]);
    expect(said([2, 1, 0], [true, true])).toEqual([
      "Of 3 skills 2 were ever opened.",
      "Of 2 connectors 2 are set up.",
    ]);
  });

  test("what is new: the licence, where there was one or none, and connectors that lead elsewhere", () => {
    const said = (name: string, was: string, ...connectors: string[]) =>
      all(
        newsFacts(
          { licence: { kind: name ? "free" : "none", name } },
          news({
            files: connectors.map((c) => ({ file: `connector:${c}`, kind: "changed" })),
            look: { ...news().look, licence: was },
          }),
          () => {},
        ).map((f) => f.said),
      );
    expect(said("MIT", "No licence", "post")).toEqual([
      "The licence changed. There was none, now it's MIT.",
      "post now leads somewhere else.",
    ]);
    expect(said("", "MIT", "post", "shed")).toEqual([
      "The licence changed. It was MIT, now there's none.",
      "post, shed now lead somewhere else.",
    ]);
  });

  test("how many of the skills could use a connector", () => {
    const wants = { wants: [["post"]] };
    const connectors = [connector("post")];
    expect(told(looked(plugin({ skills: [skill("dig", 1, wants)], connectors })))).toContain(
      "1 connector. The skill could use it.",
    );
    expect(
      told(looked(plugin({ skills: [skill("dig", 1, wants), skill("sow", 1)], connectors }))),
    ).toContain("1 connector. 1 of the 2 skills could use it.");
  });
});

test("a connector that starts a program here is told before it is taken, and nothing says that none would run", () => {
  const quiet = "Nothing in it runs by itself.";
  expect(told(looked(plugin({ connectors: [connector("post")] })))).toContain(quiet);
  const one = told(
    looked(plugin({ connectors: [connector("post"), connector("rain", "npx -y rain")] })),
  );
  expect(one).toContain(
    "One connector starts a program on this computer. Claude runs it in every session if you take that connector: npx -y rain",
  );
  expect(one).not.toContain(quiet);
  expect(
    told(looked(plugin({ connectors: [connector("a", "node a.mjs"), connector("b", "b")] }))),
  ).toContain(
    "2 connectors start a program on this computer. Claude runs them in every session if you take those connectors: node a.mjs, b",
  );
});

describe("what is shown", () => {
  test("is the same again out of its word", () => {
    const all: Shown[] = [
      { of: "kind", kind: "plugins" },
      { of: "add", kind: "skills" },
      { of: "new" },
      { of: "rule", path: "brains/a: b.md" },
      { of: "skill", set: null, name: "water" },
      { of: "skill", set: "borrowed/shed", name: "a:b" },
      { of: "connector", from: "tools@somewhere", name: "a:b" },
      { of: "plugin", id: "tools@somewhere" },
      { of: "waiting", link: "https://github.com/someone/shed" },
      { of: "news", kind: "skills", box: "shed" },
    ];
    for (const shown of all) expect(shownAt(placeOf(shown))).toEqual(shown);
  });

  test("where one is added: what was looked at for that, and never what is new in one that is held", () => {
    const at = news();
    const box = toolbox({ sets: [plugin({ held: heldFor(ON, at) })] });
    const finder = (one: LookedAt, key: string) =>
      ({ looking: { state: "here", key, at: one } }) as Finder;
    const isNew = finder(looked(plugin({}), { news: at }), `news:shed:${at.commit}`);
    expect(lookedOf(box, isNew, { of: "news", kind: "skills", box: "shed" })?.news).toBe(at);
    expect(lookedOf(box, isNew, { of: "add", kind: "skills" })).toBeNull();
    const found = finder(looked(plugin({})), "link:github.com/someone/shed");
    expect(lookedOf(box, found, { of: "add", kind: "skills" })).not.toBeNull();
  });
});
