import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { askedOf, choiceOf, openedOf, opensOf } from "../../src/main/ai/opens";
import { AGENTS } from "../../src/main/notes/foundation";
import { broughtIn, insideOf, runsIn, runsOf, saidOf } from "../../src/main/skills/brought";
import {
  accountConnectors,
  accountSets,
  aisHere,
  connectorsHere,
  markOf,
  minded,
  notedAt,
  placeholders,
  pluginsHere,
  wantsIn,
} from "../../src/main/skills/computer";
import { makeSkill, makeSkillsRoom, mySkills, switchSkill } from "../../src/main/skills/mine";
import { MOST_READ, readMine, readOf } from "../../src/main/skills/reading";
import { frontValue, namesIn, programsIn, readSkill } from "../../src/main/skills/skill";
import { withItem } from "../../src/shared/lines";
import {
  BESIDE_SKILLS,
  filesOf,
  isSkillName,
  SKILLS_LINE,
  type Skill,
  type SkillSet,
  skillNameOf,
  tellsOfSkills,
} from "../../src/shared/skills";
import { HIDDEN_KEY, madeUpComputer, skillText, waterTheBeds } from "../skills/places";

// THE TOOLBOX'S ENGINE: a skill read as an AI is given it; the person's own switched on by a shortcut
// and off again, nothing else in those places touched; one made; and what lies on a computer for
// Claude, named without a key ever coming along. Everything on scratch folders.

// `realpathSync.native`, as the engine asks: on Windows a folder has a short name too, and only the
// system itself says of both that they are one.
let root: string;
let home: string;
let own: string;
beforeEach(() => {
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-skills-")));
  home = path.join(root, "home");
  own = path.join(root, "own");
  mkdirSync(path.join(home, "brains"), { recursive: true });
  mkdirSync(own);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("a skill's front", () => {
  test("is read as YAML writes a text: plain, quoted, a block, over several lines", () => {
    const front = [
      "name: water-the-beds # its folder's name",
      'description: "Waters: \\"all\\" of them."',
      "single: 'It''s dry.'",
      "block: >-",
      "  One line,",
      "",
      "  and another.",
      "plain: begins here",
      "  and goes on",
      "last: x",
    ].join("\n");
    expect(frontValue(front, "name")).toBe("water-the-beds");
    expect(frontValue(front, "description")).toBe('Waters: "all" of them.');
    expect(frontValue(front, "single")).toBe("It's dry.");
    expect(frontValue(front, "block")).toBe("One line, and another.");
    expect(frontValue(front, "plain")).toBe("begins here and goes on");
    expect(frontValue(front, "nothing")).toBeNull();
  });

  test("a name is made out of what is typed", () => {
    expect(skillNameOf("Water the Beds!")).toBe("water-the-beds");
    expect(skillNameOf("  Süße Ähren ")).toBe("susse-ahren");
    expect(skillNameOf(`${"a".repeat(63)} b`)).toBe("a".repeat(63));
    for (const good of ["a", "a-1", "x".repeat(64)]) expect(isSkillName(good), good).toBe(true);
    for (const bad of ["", "A", "a--b", "-a", "a_b", "x".repeat(65)])
      expect(isSkillName(bad), bad).toBe(false);
  });
});

describe("what a skill holds", () => {
  test("the files its text names, and the programs it calls", () => {
    const text =
      "See `RELEASE.md`, `a/HOW IT GOES.md`, `MY.UX`, `a.b.byok`, `node x.mjs`, `https://a.b/c.md`, `near.md`.\n\n```sh\n$ git status\nnpm run check\necho gh\n```\n";
    const near = [{ path: "docs/near.md", helper: false }];
    expect(namesIn(text, near)).toEqual(["RELEASE.md", "HOW IT GOES.md"]);
    expect(programsIn(text)).toEqual(["git", "npm", "node"]);
  });

  test("one skill, whole: its line, its words, what lies beside it", async () => {
    waterTheBeds(home);
    const skill = await readSkill(path.join(home, "skills", "water-the-beds"));
    expect(skill).toMatchObject({
      name: "water-the-beds",
      lineWords: 19,
      at: "water-the-beds",
      names: ["Plan.md"],
      programs: ["node"],
      beside: [
        { path: "BEDS.md", helper: false },
        { path: "scripts/rain.mjs", helper: true },
      ],
    });
    expect(await readSkill(path.join(home, "skills", "none"))).toBeNull();
  });
});

const link = (ai = ".claude") => path.join(own, ai, "skills", "water-the-beds");

describe("the person's own", () => {
  test("one is switched on by a shortcut that leads to it, for each AI alone, and off again", async () => {
    waterTheBeds(home);
    const of = async () => (await mySkills(home, own))[0]?.on;
    expect(await of()).toEqual({ claude: "off", others: "off" });
    await switchSkill(home, own, "water-the-beds", "claude", true);
    expect(await of()).toEqual({ claude: "on", others: "off" });
    expect(lstatSync(link()).isSymbolicLink()).toBe(true);
    expect(realpathSync.native(link())).toBe(path.join(home, "skills", "water-the-beds"));
    expect(readFileSync(path.join(link(), "SKILL.md"), "utf8")).toContain("water-the-beds");
    // once more changes nothing
    await switchSkill(home, own, "water-the-beds", "claude", true);
    await switchSkill(home, own, "water-the-beds", "others", true);
    expect(await of()).toEqual({ claude: "on", others: "on" });
    await switchSkill(home, own, "water-the-beds", "claude", false);
    expect(existsSync(link())).toBe(false);
    expect(await of()).toEqual({ claude: "off", others: "on" });
    // the skill itself is where it was, whole
    expect(existsSync(path.join(home, "skills", "water-the-beds", "scripts", "rain.mjs"))).toBe(
      true,
    );
  });

  test("something else of that name in the AI's place is left alone, whichever way it is pressed", async () => {
    waterTheBeds(home);
    mkdirSync(link(), { recursive: true });
    writeFileSync(path.join(link(), "SKILL.md"), "theirs");
    const elsewhere = path.join(root, "elsewhere");
    mkdirSync(elsewhere);
    mkdirSync(path.dirname(link(".agents")), { recursive: true });
    symlinkSync(elsewhere, link(".agents"), process.platform === "win32" ? "junction" : "dir");
    expect((await mySkills(home, own))[0]?.on).toEqual({ claude: "taken", others: "taken" });
    for (const ai of ["claude", "others"] as const)
      for (const on of [true, false])
        await expect(switchSkill(home, own, "water-the-beds", ai, on)).rejects.toMatchObject({
          reason: "exists",
        });
    expect(readFileSync(path.join(link(), "SKILL.md"), "utf8")).toBe("theirs");
    expect(realpathSync.native(link(".agents"))).toBe(elsewhere);
  });

  test("the home moved: the shortcut leads nowhere, counts as off, and is made anew", async () => {
    waterTheBeds(home);
    await switchSkill(home, own, "water-the-beds", "claude", true);
    const moved = path.join(root, "moved");
    renameSync(home, moved);
    expect((await mySkills(moved, own))[0]?.on.claude).toBe("off");
    await switchSkill(moved, own, "water-the-beds", "claude", true);
    expect(realpathSync.native(link())).toBe(path.join(moved, "skills", "water-the-beds"));
  });

  test("a skill that is gone is not switched, nor anything outside the home", async () => {
    waterTheBeds(home);
    await switchSkill(home, own, "water-the-beds", "claude", true);
    rmSync(path.join(home, "skills", "water-the-beds"), { recursive: true });
    expect(await mySkills(home, own)).toEqual([]);
    await expect(switchSkill(home, own, "water-the-beds", "claude", false)).rejects.toMatchObject({
      reason: "missing",
    });
    for (const out of ["../brains", "..", "", "water-the-beds/scripts"])
      await expect(switchSkill(home, own, out, "claude", true), out).rejects.toMatchObject({
        reason: "name",
      });
    expect(readdirSync(path.join(own, ".claude", "skills"))).toEqual(["water-the-beds"]);
  });

  test("what keeps an AI from one is said", async () => {
    const put = (folder: string, text: string | null) => {
      mkdirSync(path.join(home, "skills", folder), { recursive: true });
      if (text !== null) writeFileSync(path.join(home, "skills", folder, "SKILL.md"), text);
    };
    put("a-good-one", skillText("a-good-one", "Good."));
    put("another-name", skillText("its-name", "Named."));
    put("Bad Name", skillText("Bad Name", "Named."));
    put("no-line", "# Only words\n");
    put("nothing", null);
    writeFileSync(path.join(home, "skills", "README.md"), "no skill");
    const faults = (await mySkills(home, own)).map((s) => [s.folder, s.fault]);
    expect(Object.fromEntries(faults)).toEqual({
      "a-good-one": null,
      "another-name": "name",
      "Bad Name": "name",
      "no-line": "no-line",
      nothing: "unread",
    });
  });

  test("a new one: its folder, its name and its line, whatever marks are in it; never over another", async () => {
    const line = 'Waters: all of them. Use it when I say "water".';
    expect(await makeSkill(home, "water-it", line)).toBe("skills/water-it/SKILL.md");
    const text = readFileSync(path.join(home, "skills", "water-it", "SKILL.md"), "utf8");
    expect(text).toMatch(/^---\nname: water-it\ndescription: ".*"\n---\n\n# Water it\n$/);
    expect((await mySkills(home, own))[0]).toMatchObject({ line, fault: null });
    await makeSkill(home, "sow", "Sows  the\nseeds.");
    expect((await mySkills(home, own))[0]).toMatchObject({
      folder: "sow",
      line: "Sows the seeds.",
    });
    await expect(makeSkill(home, "water-it", "x")).rejects.toMatchObject({ reason: "exists" });
    for (const bad of ["Water", "../out", "", "con"])
      await expect(makeSkill(home, bad, "x"), bad).rejects.toMatchObject({ reason: "name" });
    await expect(makeSkill(home, "sow-more", " ")).rejects.toMatchObject({ reason: "name" });
    expect(readFileSync(path.join(home, "skills", "water-it", "SKILL.md"), "utf8")).toBe(text);
  });

  test("their room: a folder, and the line that tells an AI of it, under the one for the parts", async () => {
    expect(await makeSkillsRoom(home)).toEqual({ folder: true });
    expect(await makeSkillsRoom(home)).toEqual({ folder: true });
    expect(tellsOfSkills(AGENTS)).toBe(false);
    const told = withItem(AGENTS, SKILLS_LINE, BESIDE_SKILLS);
    expect(tellsOfSkills(told)).toBe(true);
    const lines = told.split("\n");
    expect(lines.indexOf(SKILLS_LINE)).toBe(lines.findIndex((l) => l.includes("`parts/`")) + 1);
  });
});

describe("what lies on the computer for Claude", () => {
  const all = async () => {
    const { places } = madeUpComputer(root);
    const where = { own: places, apps: path.join(places, "apps") };
    return Promise.all([
      accountSets(where),
      connectorsHere(where),
      accountConnectors(where),
      aisHere(where),
    ]);
  };

  test("the account's plugins and the app's own skills, as the app noted them", async () => {
    const [sets] = await all();
    expect(sets.map(({ name, kind, where, enabled }) => [name, kind, where, enabled])).toEqual([
      ["Claude app", "app", "account", true],
      ["Seeds", "plugin", "account", true],
    ]);
    expect(sets[0]?.skills[0]).toMatchObject({
      name: "letters",
      line: "Writes letters, long ones too.",
    });
  });

  test("the connectors by name alone: no key beside one ever comes along", async () => {
    const found = await all();
    const [, own, connected, here] = found;
    expect(own).toEqual([
      { name: "weather", where: "computer", net: true, setUp: true, can: null },
      { name: "almanac", where: "computer", net: false, setUp: true, can: null },
    ]);
    expect(connected).toEqual([
      {
        name: "Mail",
        where: "account",
        net: true,
        setUp: true,
        can: 3,
        host: "mail.invalid",
        // whether one changes something, only where it says so
        abilities: [
          { name: "count", line: "", looks: null },
          { name: "find_mail", line: "Finds it.", looks: true },
          { name: "send_mail", line: "Sends it.", looks: false },
        ],
      },
    ]);
    expect(here).toEqual(["claude"]);
    expect(JSON.stringify(found)).not.toContain(HIDDEN_KEY);
  });

  test("where nothing of it is there, or it is no longer what it was, nothing is shown and nothing breaks", async () => {
    const where = { own, apps: path.join(own, "apps"), bin: path.join(own, "claude") };
    writeFileSync(path.join(own, ".claude.json"), "{ broken");
    expect(
      await Promise.all([accountSets(where), connectorsHere(where), accountConnectors(where)]),
    ).toEqual([[], [], []]);
    expect(await pluginsHere(where)).toEqual({ program: false, sets: [] });
    mkdirSync(path.join(own, "apps", "Claude", "plugin-list", "a", "b"), { recursive: true });
    writeFileSync(
      path.join(own, "apps", "Claude", "plugin-list", "a", "b", "plugins.json"),
      '{"plugins":[1,{"id":2},{"installPath":"/nowhere"}]}',
    );
    expect(await accountSets(where)).toEqual([]);
  });
});

describe("how things hang together", () => {
  test("a word that stands for a connector, by the plugin's own table; any one named beside it will do", () => {
    const table =
      "| Category | Placeholder | Included servers | Other |\n|--|--|--|--|\n| Chat | `~~chat` | Slack | Teams |\n| Tracker | `~~the tracker` | Linear, Atlassian (Jira/Confluence), Nobody | — |\n| Data | `~~data` | — | Mixpanel |\n";
    const known = ["slack", "linear", "atlassian", "figma"];
    const words = placeholders(table, known);
    expect([...words]).toEqual([
      ["~~chat", ["slack"]],
      ["~~the tracker", ["linear", "atlassian"]],
    ]);
    expect(wantsIn("Put it into ~~The tracker, with ~~data.", known, words)).toEqual([
      ["linear", "atlassian"],
    ]);
    // one called by its name, and only as a connector
    expect(wantsIn("Over the Figma connector, or mcp__slack__post.", known)).toEqual([
      ["slack"],
      ["figma"],
    ]);
    expect(wantsIn("Figma files, a linear way, Slack.", known)).toEqual([]);
  });

  // the made-up program is a script a shell starts: on Windows the window's check covers it
  test.skipIf(process.platform === "win32")(
    "a plugin's connectors: waiting for a sign-in, without an address, leading where a connector leads; and what was opened",
    async () => {
      const { places, bin } = madeUpComputer(root);
      const program = path.join(bin, "claude");
      writeFileSync(program, `#!/bin/sh\ncat "${path.join(bin, "plugins.json")}"\n`);
      chmodSync(program, 0o755);
      const where = { own: places, apps: path.join(places, "apps"), bin: program };
      const [mind, account] = await Promise.all([minded(where), accountConnectors(where)]);
      const { sets } = await pluginsHere(where, mind, account);
      expect(sets.map((s) => s.name)).toEqual(["Garden tools"]);
      expect(sets[0]?.connectors).toEqual([
        { name: "shed", setUp: false, through: null, calls: null },
        { name: "post", setUp: null, through: "Mail", calls: null },
        { name: "paper", setUp: false, through: null, calls: null },
      ]);
      expect(sets[0]?.skills.map((s) => [s.name, s.opened, s.wants])).toEqual([
        ["oil", 3, []],
        ["sharpen", 0, [["shed", "paper"]]],
      ]);
      expect(JSON.stringify(sets)).not.toContain(HIDDEN_KEY);
      expect(JSON.stringify(sets)).not.toContain("invalid");
    },
  );

  test("where Claude keeps no count, none is made up", async () => {
    expect((await minded({ own, apps: own })).opened).toBeNull();
    waterTheBeds(home);
    expect((await mySkills(home, own))[0]?.opened).toBeNull();
  });
});

describe("what is in a plugin, and read of it", () => {
  // what Claude's program would name, asked for without it: the folder of the made-up plugin
  const tools = () => path.join(madeUpComputer(root).places, "tools");
  const jsonOf = async (file: string) => {
    try {
      return JSON.parse(readFileSync(file, "utf8")) as unknown;
    } catch {
      return null;
    }
  };

  test("its commands and helpers: what its card names, else what lies in the usual folder; nothing outside it", async () => {
    const at = tools();
    const card = (await jsonOf(path.join(at, ".claude-plugin", "plugin.json"))) as {
      commands: string[];
    };
    const rake = { name: "rake", line: "Rakes.", lineWords: 1, words: 2, file: "commands/rake.md" };
    expect(await broughtIn(at, card.commands, "commands")).toEqual([rake]);
    expect((await broughtIn(at, "./commands", "commands")).map((c) => c.name)).toEqual([
      "_how",
      "rake",
    ]);
    expect(await broughtIn(at, undefined, "agents")).toEqual([
      {
        name: "gardener",
        line: "Knows it all.",
        lineWords: 3,
        words: 0,
        file: "agents/gardener.md",
      },
    ]);
    expect(await broughtIn(at, undefined, "nowhere")).toEqual([]);
    for (const out of ["../a.md", "a/../../b.md", "", "./", ".hidden/a.md"])
      expect(insideOf(out), out).toBeNull();
    expect(insideOf(".\\hooks\\a.mjs")).toBe("hooks/a.mjs");
  });

  test("a line kept for the person to call by its name is read at no start, in a skill and in a command", async () => {
    const quiet = (value: string) =>
      `---\nname: dig\ndescription: Digs it all up.\ndisable-model-invocation: ${value}\n---\n`;
    const folder = path.join(root, "quiet");
    mkdirSync(path.join(folder, "commands"), { recursive: true });
    mkdirSync(path.join(folder, "dig"));
    writeFileSync(path.join(folder, "commands", "dig.md"), quiet("true"));
    expect(await broughtIn(folder, undefined, "commands")).toMatchObject([
      { line: "Digs it all up.", lineWords: 0 },
    ]);
    for (const [value, lineWords] of [
      ["true # by me alone", 0],
      ["false", 4],
    ] as const) {
      writeFileSync(path.join(folder, "dig", "SKILL.md"), quiet(value));
      expect(await readSkill(path.join(folder, "dig")), value).toMatchObject({
        line: "Digs it all up.",
        lineWords,
      });
    }
  });

  test("what is run is told in one line, says when it was cut, and holds no letter that hides or turns it", () => {
    expect(saidOf("  npx  -y\n\tshed ")).toBe("npx -y shed");
    const long = saidOf(`npx shed ${"a".repeat(300)} && other`);
    expect(long).toHaveLength(160);
    expect(long.endsWith("…")).toBe(true);
    expect(saidOf(`npx ${"b".repeat(156)}`).endsWith("…")).toBe(false);
    expect(saidOf("run \u202Egnihton\u202C\u200B now")).toBe("run gnihton now");
  });

  test("what it runs by itself, and when: its file where it lies in the plugin, else the words", async () => {
    const at = tools();
    const runs = await runsOf(at, {}, jsonOf);
    expect(runs.map((r) => [r.event, r.only, r.file])).toEqual([
      ["SessionStart", "", "hooks/look.mjs"],
      ["SessionStart", "", null],
      ["PostToolUse", "Skill", "hooks/look.mjs"],
    ]);
    expect(runs[1]?.calls).toBe("true");
    // held by the card itself, or in a file it names
    const own = { SessionEnd: [{ hooks: [{ type: "prompt", prompt: "Say  goodbye." }] }] };
    expect((await runsOf(at, { hooks: own }, jsonOf)).at(-1)).toEqual({
      event: "SessionEnd",
      only: "",
      calls: "Say goodbye.",
      file: null,
    });
    expect(await runsOf(at, { hooks: "./hooks/hooks.json" }, jsonOf)).toHaveLength(3);
    // one that is not there, or leads out of the plugin, is no file to be read
    const lost = (file: string) => ({
      Stop: [{ hooks: [{ command: `node "\${CLAUDE_PLUGIN_ROOT}/${file}"` }] }],
    });
    for (const file of ["hooks/gone.mjs", "../../own/.claude.json"])
      expect((await runsOf(at, { hooks: lost(file) }, jsonOf)).at(-1)?.file, file).toBeNull();
    expect(runsIn("broken")).toEqual([]);
  });

  test("of the account's plugins and the app's skills a file is read once it was named, and none other", async () => {
    const { places } = madeUpComputer(root);
    const [app, seeds] = await accountSets({ own: places, apps: path.join(places, "apps") });
    if (!app || !seeds) throw new Error("two of them");
    expect(filesOf(app)).toEqual(["letters/SKILL.md"]);
    expect((await readOf(app, app.folder, "letters/SKILL.md")).text).toContain("Writes letters");
    expect(filesOf(seeds)).toEqual(["skills/sow/SKILL.md"]);
    writeFileSync(path.join(seeds.folder, "skills", "sow", "later.md"), HIDDEN_KEY);
    for (const file of [
      "skills/sow/later.md",
      ".claude-plugin/plugin.json",
      "../../../../../../.claude.json",
      "skills/sow/../sow/SKILL.md",
    ])
      await expect(readOf(seeds, seeds.folder, file), file).rejects.toMatchObject({
        reason: "outside",
      });
    // named, and a shortcut out of it since: it is not followed
    const file = path.join(seeds.folder, "skills", "sow", "SKILL.md");
    rmSync(file);
    await expect(readOf(seeds, seeds.folder, "skills/sow/SKILL.md")).rejects.toMatchObject({
      reason: "missing",
    });
    if (process.platform !== "win32") {
      symlinkSync(path.join(places, ".claude.json"), file);
      await expect(readOf(seeds, seeds.folder, "skills/sow/SKILL.md")).rejects.toMatchObject({
        reason: "outside",
      });
    }
  });

  test("one's own: whatever lies in `skills/` and is text; a very long one up to where it is cut", async () => {
    waterTheBeds(home);
    const folder = path.join(home, "skills", "water-the-beds");
    expect(await readMine(home, "water-the-beds/scripts/rain.mjs")).toEqual({
      text: "// how much rain fell\n",
      cut: 0,
    });
    writeFileSync(path.join(folder, "picture.png"), Buffer.from([1, 0, 2]));
    writeFileSync(path.join(folder, "long.txt"), "a".repeat(MOST_READ + 7));
    expect((await readMine(home, "water-the-beds/long.txt")).cut).toBe(7);
    const refused = (file: string) =>
      readMine(home, file).then(
        () => null,
        (e) => e.reason,
      );
    expect(await refused("water-the-beds/picture.png")).toBe("not-text");
    expect(await refused("water-the-beds/none.md")).toBe("missing");
    expect(await refused("water-the-beds")).toBe("missing");
    expect(await refused("../brains/a.md")).toBe("outside");
  });
});

describe("what changes outside the home", () => {
  test("has another mark once something of it changed, and the same when a note is only written anew", async () => {
    const { places } = madeUpComputer(root);
    const where = { own: places, apps: path.join(places, "apps") };
    const note = path.join(where.apps, "Claude", "plugin-list", "a", "b", "plugins.json");
    const own = path.join(places, ".claude.json");
    let hour = 1;
    const put = (file: string, text: string) => {
      writeFileSync(file, text);
      // each written an hour after the other
      utimesSync(file, new Date(), new Date(Date.UTC(2027, 0, 1, hour++)));
    };
    const first = await markOf(where);
    expect(first).toMatch(/^[0-9a-f]{64}$/);

    put(note, readFileSync(note, "utf8"));
    expect(await markOf(where)).toBe(first);
    expect(await notedAt(where)).toBe(Date.UTC(2027, 0, 1, 1));
    put(note, '{"plugins":[]}');
    const second = await markOf(where);
    expect(second).not.toBe(first);
    expect(await accountSets(where)).toHaveLength(1);

    // of Claude's own large file only the connectors' names and the counts are of interest
    const kept = JSON.parse(readFileSync(own, "utf8"));
    put(own, JSON.stringify({ ...kept, somethingElse: 1 }));
    expect(await markOf(where)).toBe(second);
    put(own, JSON.stringify({ ...kept, mcpServers: { ...kept.mcpServers, rain: {} } }));
    const third = await markOf(where);
    expect(third).not.toBe(second);
    waterTheBeds(home);
    await switchSkill(home, places, "water-the-beds", "claude", true);
    expect(await markOf(where)).not.toBe(third);
  });

  test("on a computer without any of it there is a mark all the same, and no note", async () => {
    const where = { own, apps: path.join(own, "apps") };
    expect(await markOf(where)).toBe(await markOf(where));
    expect(await notedAt(where)).toBeNull();
  });
});

describe("which skill a sentence opens", () => {
  const skill = (name: string, line: string): Skill => ({
    name,
    line,
    lineWords: 1,
    words: 1,
    at: name,
    names: [],
    programs: [],
    wants: [],
    beside: [],
    opened: null,
  });
  const mine = [
    {
      ...skill("water", "Waters.\nAll."),
      folder: "water",
      on: { claude: "off", others: "off" },
      fault: null,
    },
    { ...skill("mute", ""), folder: "mute", on: { claude: "on", others: "off" }, fault: "no-line" },
  ] as const;
  const set = (id: string, enabled: boolean) =>
    ({
      id,
      name: id,
      called: id,
      where: "computer",
      kind: "plugin",
      enabled,
      skills: [skill("oil", "Oils.")],
      version: null,
      connectors: [],
      commands: [],
      helpers: [],
      runs: [],
      about: [],
    }) satisfies SkillSet;
  const choice = choiceOf({ mine: [...mine], sets: [set("tools", true), set("off", false)] });

  test("the AI is shown what one sees: mine on or off, and what else is on, a line for each", () => {
    expect(askedOf(choice, "Water them.")).toBe(
      "<skills>\n1. water: Waters. All.\n2. oil: Oils.\n</skills>\n<sentence>\nWater them.\n</sentence>",
    );
  });

  test("what it names is one of them, or none; anything else is no answer", () => {
    const read = opensOf(choice);
    expect(openedOf(choice, read({ text: "1" }) ?? "")).toEqual({ set: null, name: "water" });
    expect(openedOf(choice, read({ text: " 2." }) ?? "")).toEqual({ set: "tools", name: "oil" });
    expect(openedOf(choice, read({ text: "None." }) ?? "")).toBeNull();
    for (const text of ["3", "0", "water", "1 or 2", ""]) expect(read({ text }), text).toBeNull();
    expect(read(null)).toBeNull();
  });
});
