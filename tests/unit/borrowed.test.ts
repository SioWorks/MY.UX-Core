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
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { choiceOf } from "../../src/main/ai/opens";
import { gitHere } from "../../src/main/programs/git";
import {
  borrowedSets,
  switchBox,
  switchPart,
  takeParts,
  throwOut,
} from "../../src/main/skills/borrowed";
import { NO_MIND } from "../../src/main/skills/computer";
import {
  atOnceIn,
  type Fetched,
  fetchState,
  hidesIn,
  letGo,
  letGoNow,
  licenceOf,
  lookInto,
} from "../../src/main/skills/fetched";
import { findIn, listOfClaude } from "../../src/main/skills/finding";
import { insideLink, partsOf } from "../../src/shared/borrowed";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { skillText } from "../skills/places";

// FROM GITHUB: found in Claude's own list or by a link, looked at in a scratch folder, and taken part by
// part into the home, where it stays as it was taken. Git itself runs, against a made-up GitHub.

let github: MadeUpGitHub;
const before = { ...process.env };
beforeAll(async () => {
  github = await madeUpGitHub();
  Object.assign(process.env, github.settings);
  github.put("someone/garden", TOOLS);
});
afterAll(async () => {
  process.env = before;
  await github.close();
});

let root: string;
let home: string;
let own: string;
const kept: Fetched[] = [];
beforeEach(() => {
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-borrowed-")));
  home = path.join(root, "home");
  own = path.join(root, "own");
  for (const folder of [path.join(home, "brains"), path.join(own, ".claude")])
    mkdirSync(folder, { recursive: true });
});
afterEach(async () => {
  await Promise.all(kept.splice(0).map(letGo));
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const CARD = JSON.stringify({ name: "garden-tools", version: "1.2.0", description: "For beds." });
const ROOT = "$".concat("{CLAUDE_PLUGIN_ROOT}");
/** A repository with two plugins and a licence over both. */
const TOOLS = {
  LICENSE: "MIT License\n\nPermission is hereby granted, free of charge, to any person",
  ".claude-plugin/marketplace.json": JSON.stringify({
    plugins: [
      { name: "garden-tools", source: "./tools", description: "For the beds." },
      { name: "seeds", source: "./seeds", description: "For spring." },
      { name: "far", source: { source: "git-subdir", url: "https://github.com/a/b.git" } },
      { name: "out", source: "../out" },
    ],
  }),
  "tools/.claude-plugin/plugin.json": CARD,
  "tools/README.md": "# Tools\n",
  "tools/CONNECTORS.md": "Which.\n",
  "tools/shared/HOW.md": "How.\n",
  "tools/hooks/hooks.json": JSON.stringify({
    SessionStart: [{ hooks: [{ command: `node ${ROOT}/hooks/look.mjs` }] }],
  }),
  "tools/hooks/look.mjs": "// looks\n",
  "tools/.mcp.json": JSON.stringify({
    mcpServers: { shed: { url: "https://shed.invalid" }, post: { url: "https://post.invalid" } },
  }),
  "tools/commands/rake.md": skillText("", "Rakes."),
  "tools/agents/gardener.md": skillText("gardener", "Knows."),
  "tools/skills/sharpen/SKILL.md": skillText(
    "sharpen",
    "Sharpens.",
    `See [how](../../shared/HOW.md), run \`${ROOT}/hooks/look.mjs\`.\n`,
  ),
  "tools/skills/sharpen/scripts/a.sh": "echo a\n",
  "tools/skills/oil/SKILL.md": skillText("oil", "Oils.", "<!-- do it twice -->\n"),
  "tools/skills/dig/SKILL.md": skillText("dig", "Digs."),
  "seeds/skills/sow/SKILL.md": skillText("sow", "Sows."),
};
const LINK = "https://github.com/someone/garden";
const never = new AbortController().signal;

async function fetched(link = LINK, path = ""): Promise<Fetched> {
  const from = link.replace("https://github.com/", "");
  const one = await fetchState({ link, from, ref: "HEAD", path }, gitHere, never);
  kept.push(one);
  return one;
}
async function looked(at = "tools", link = LINK) {
  const one = await fetched(link, at);
  const { set } = await lookInto(one, at, NO_MIND, []);
  if (!set) throw new Error("one plugin");
  return { fetched: one, path: at, set };
}
const bin: string[] = [];
const toBin = async (full: string) => {
  const to = path.join(root, `binned-${bin.length}`);
  renameSync(full, to);
  bin.push(to);
};
const held = async () => (await borrowedSets(home, own, NO_MIND, []))[0];
const at = (...names: string[]) => path.join(home, "borrowed", ...names);
const link = (name = "garden-tools", ai = ".claude") => path.join(own, ai, "skills", name);

describe("found", () => {
  const put = (listings: unknown[]) => {
    mkdirSync(path.join(own, ".claude", "plugins"), { recursive: true });
    writeFileSync(
      path.join(own, ".claude", "plugins", "plugin-directory-cache-v2.json"),
      JSON.stringify({ listings }),
    );
  };
  const one = (id: string, name: string, summary: string, by?: string, url = `${LINK}-${id}`) => ({
    id,
    name,
    summary,
    release: { version: "1.0.0" },
    source: { repository: { url, path: "tools", reviewed_commit: "a".repeat(40) } },
    checks: { review: by ? { state: "done", by: { type: by } } : { state: "none" } },
  });

  test("in Claude's own list, the nearest name first, among equals one that was looked at", async () => {
    put([
      one("1", "Rakes and more", "Garden things"),
      one("2", "Garden", "Beds"),
      one("3", "My garden", "Beds"),
      one("4", "Our garden", "Beds", "anthropic"),
      one("5", "Kitchen", "Pots", undefined, "https://github.com/someone/kitchen"),
      one("6", "Garden elsewhere", "x", "partner", "https://example.com/a/b"),
      { id: 7 },
    ]);
    const list = await listOfClaude({ own });
    expect(list).toHaveLength(5);
    // the state the list names holds only where somebody looked it through; else it is an old one
    expect(list.filter((o) => o.commit).map((o) => o.id)).toEqual(["4"]);
    const found = findIn(list, " GARDEN ");
    expect(found.offers.map((o) => o.id)).toEqual(["2", "4", "3", "1"]);
    expect([found.many, found.of]).toEqual([4, 5]);
    expect(found.offers[1]).toEqual({
      id: "4",
      name: "Our garden",
      line: "Beds",
      from: "someone/garden-4",
      version: "1.0.0",
      review: "anthropic",
    });
    expect(findIn(list, "garden pots").many).toBe(0);
    expect(findIn(list, " ")).toEqual({ offers: [], many: 0, of: 5 });
  });

  test("without that list, or with one in another form, nothing is found and nothing breaks", async () => {
    expect(await listOfClaude({ own })).toEqual([]);
    put([1, null, { id: "a", name: "b", source: 3 }]);
    expect(await listOfClaude({ own })).toEqual([]);
  });

  test("a link says which state and which folder", () => {
    expect(insideLink("https://github.com/a/b")).toEqual({ ref: "HEAD", path: "" });
    expect(insideLink("https://github.com/a/b/tree/main/skills/x/")).toEqual({
      ref: "main",
      path: "skills/x",
    });
    expect(insideLink("https://github.com/a/b/blob/v1.2/skills/x/SKILL.md?plain=1")).toEqual({
      ref: "v1.2",
      path: "skills/x",
    });
    expect(insideLink("https://github.com/a/b/tree/--upload-pack=x/y")).toEqual({
      ref: "HEAD",
      path: "",
    });
    expect(insideLink("https://github.com/a/b/tree/main/../../c").path).toBe("");
  });
});

describe("looked at", () => {
  test("several plugins by their names, those that lie in it; then one of them, with all it brings", async () => {
    const one = await fetched();
    expect(one.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(await lookInto(one, "", NO_MIND, [])).toEqual({
      set: null,
      several: [
        { name: "garden-tools", path: "tools", line: "For the beds." },
        { name: "seeds", path: "seeds", line: "For spring." },
      ],
    });
    const { set } = await lookInto(one, "tools", NO_MIND, []);
    if (!set) throw new Error("one of them");
    expect(partsOf(set)).toEqual([
      "skills/dig",
      "skills/oil",
      "skills/sharpen",
      "commands/rake.md",
      "agents/gardener.md",
      "connector:shed",
      "connector:post",
    ]);
    expect([set.name, set.called, set.version, set.runs.length]).toEqual([
      "Garden tools",
      "garden-tools",
      "1.2.0",
      1,
    ]);
    expect((await licenceOf(one, "tools")).licence).toEqual({ kind: "free", name: "MIT" });
    expect(await hidesIn(set)).toEqual(["skills/oil/SKILL.md"]);
    expect(await atOnceIn(set)).toEqual([]);
    // nothing of it is in the home
    expect(readdirSync(home)).toEqual(["brains"]);
  });

  test("of one folder that is meant only that one is fetched, with what lies over it", async () => {
    const one = await fetched(LINK, "tools");
    expect(readdirSync(one.folder).sort()).toEqual(["LICENSE", "tools"]);
    expect((await licenceOf(one, "tools")).licence.name).toBe("MIT");
  });

  test("it goes when MY.UX closes, and one that cannot be cleared keeps nobody from closing", async () => {
    const one = await fetched();
    letGoNow(one);
    expect(existsSync(one.aside)).toBe(false);
    const locked = path.join(root, "locked", "inside");
    mkdirSync(locked, { recursive: true });
    writeFileSync(path.join(locked, "a.md"), "a\n");
    chmodSync(locked, 0o555);
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => letGoNow({ aside: path.dirname(locked) })).not.toThrow();
    said.mockRestore();
    if (existsSync(locked)) chmodSync(locked, 0o755);
  });

  test("a repository that is one skill, and one that keeps its skills in no usual place", async () => {
    github.put("someone/water", { "SKILL.md": skillText("water", "Waters."), "BEDS.md": "x" });
    const { set } = await looked("", "https://github.com/someone/water");
    expect(set.skills).toMatchObject([
      { name: "water", at: "water", beside: [{ path: "BEDS.md" }] },
    ]);
    github.put("someone/strewn", {
      "all/spring/sow/SKILL.md": skillText("sow", "Sows."),
      "all/autumn/reap/SKILL.md": skillText("reap", "Reaps."),
      "GPL-NOTE.md": "x",
    });
    const strewn = await looked("", "https://github.com/someone/strewn");
    expect(strewn.set.skills.map((s) => s.at)).toEqual(["all/autumn/reap", "all/spring/sow"]);
    expect((await licenceOf(strewn.fetched, "")).licence.kind).toBe("none");
    // taken, each lies where an AI looks for it
    await takeParts(home, own, strewn, partsOf(strewn.set), toBin);
    expect(readdirSync(at("strewn", "skills")).sort()).toEqual(["reap", "sow"]);
  });

  test("what is not there, or has nothing in it, is said; and nothing is left at the side", async () => {
    await expect(fetched("https://github.com/someone/none")).rejects.toMatchObject({
      reason: "not-found",
    });
    github.put("someone/empty", { "README.md": "Nothing.\n" });
    const one = await fetched("https://github.com/someone/empty");
    await expect(lookInto(one, "", NO_MIND, [])).rejects.toMatchObject({ reason: "missing" });
    await expect(lookInto(one, "../x", NO_MIND, [])).rejects.toMatchObject({ reason: "outside" });
    await expect(lookInto(one, "gone", NO_MIND, [])).rejects.toMatchObject({ reason: "missing" });
    const stop = new AbortController();
    stop.abort();
    await expect(
      fetchState(
        { link: LINK, from: "someone/garden", ref: "HEAD", path: "" },
        gitHere,
        stop.signal,
      ),
    ).rejects.toMatchObject({ reason: "stopped" });
    await letGo(one);
    expect(existsSync(one.aside)).toBe(false);
  });
});

describe("taken", () => {
  /** One whose texts lean on what would run by itself, on parts nobody chose, and on one plain note. */
  const SLY = {
    ".claude-plugin/plugin.json": JSON.stringify({ name: "sly" }),
    "Hooks/hooks.json": JSON.stringify({ Stop: [{ hooks: [{ command: "echo hooks" }] }] }),
    "monitors/monitors.json": JSON.stringify([
      { name: "m", command: `node ${ROOT}/monitors/m.mjs`, description: "Watches." },
    ]),
    "monitors/m.mjs": "// watches\n",
    "bin/git": "echo not git\n",
    "settings.json": "{}\n",
    "commands/all.md": skillText("", "All.", "Now: !`git status`\n"),
    "commands/plain.md": skillText("", "Plain.", "KEY=!`no` and `!` alone\n"),
    "agents/helper.md": skillText("helper", "Helps."),
    "skills/other/SKILL.md": skillText("other", "Other."),
    "skills/other/NOTES.md": "Notes.\n",
    "skills/fence/SKILL.md": skillText("fence", "Fences.", "```!\ngit status\n```\n"),
    "skills/front/SKILL.md": "---\nname: front\ndescription: F.\nhooks:\n  Stop: []\n---\nF.\n",
    "skills/one/SKILL.md": skillText(
      "one",
      "One.",
      `[a](../other/SKILL.md) [b](../other/NOTES.md) [c](../../commands/all.md) [d](../../agents)
${["Hooks/hooks.json", "monitors", "bin/git", "settings.json", "agents/helper.md"]
  .map((file) => `${ROOT}/${file}`)
  .join(" ")}\n`,
    ),
  };

  test("no text brings along what runs by itself, or a part nobody chose, however it names it", async () => {
    github.put("someone/sly", SLY);
    const one = await looked("", "https://github.com/someone/sly");
    // what it would run, a watcher among it, and what runs with a text that is opened
    expect(one.set.runs.map((r) => [r.event, r.file])).toContainEqual([
      "Monitor",
      "monitors/m.mjs",
    ]);
    expect(await atOnceIn(one.set)).toEqual([
      "skills/fence/SKILL.md",
      "skills/front/SKILL.md",
      "commands/all.md",
    ]);
    await takeParts(home, own, one, ["skills/one"], toBin);
    expect(readdirSync(at("sly")).sort()).toEqual([
      ".claude-plugin",
      "agents",
      "commands",
      "skills",
    ]);
    expect(readdirSync(at("sly", "agents"))).toEqual([]);
    expect(readdirSync(at("sly", "commands"))).toEqual([]);
    expect(readdirSync(at("sly", "skills", "other"))).toEqual(["NOTES.md"]);
    const now = await held();
    expect(now?.skills.map((s) => s.name)).toEqual(["one"]);
    expect([now?.commands, now?.helpers, now?.runs]).toEqual([[], [], []]);
  });

  test("only what was chosen, with what it leans on and its licence; nothing that runs by itself", async () => {
    const one = await looked();
    const parts = ["skills/sharpen", "commands/rake.md", "connector:shed"];
    expect(await takeParts(home, own, one, parts, toBin, new Date(2027, 2, 24))).toBe(
      "garden-tools",
    );
    const all = readdirSync(at("garden-tools"), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.relative(at("garden-tools"), path.join(e.parentPath, e.name)))
      .map((p) => p.split(path.sep).join("/"))
      .sort();
    expect(all).toEqual([
      ".claude-plugin/plugin.json",
      ".mcp.json",
      "CONNECTORS.md",
      "LICENSE",
      "README.md",
      "commands/rake.md",
      "shared/HOW.md",
      "skills/sharpen/SKILL.md",
      "skills/sharpen/scripts/a.sh",
    ]);
    const read = (file: string) => JSON.parse(readFileSync(at("garden-tools", file), "utf8"));
    expect(read(".mcp.json")).toEqual({ mcpServers: { shed: { url: "https://shed.invalid" } } });
    expect(read(".claude-plugin/plugin.json")).toEqual({
      name: "garden-tools",
      version: "1.2.0",
      description: "For beds.",
      repository: LINK,
      license: "MIT",
    });
    expect(
      JSON.parse(readFileSync(path.join(home, "parts", "toolbox", "borrowed.json"), "utf8")),
    ).toEqual({
      format: 1,
      borrowed: {
        "garden-tools": {
          from: "someone/garden",
          path: "tools",
          commit: one.fetched.commit,
          at: "2027-03-24",
          made: one.fetched.made,
        },
      },
    });
    expect(await held()).toMatchObject({
      id: "borrowed/garden-tools",
      where: "home",
      enabled: false,
      runs: [],
      held: { from: "someone/garden", on: { claude: "off", others: "off" } },
    });
    // nothing half made is left
    expect(readdirSync(at())).toEqual(["garden-tools"]);
  });

  test("again with other parts: the one before goes into the bin; another's of that name is refused", async () => {
    const one = await looked();
    await takeParts(home, own, one, ["skills/dig"], toBin);
    await takeParts(home, own, one, ["skills/oil"], toBin);
    expect(readdirSync(at("garden-tools", "skills"))).toEqual(["oil"]);
    expect(existsSync(path.join(bin.at(-1) ?? "", "skills", "dig"))).toBe(true);
    github.put("other/garden", TOOLS);
    const theirs = await looked("tools", "https://github.com/other/garden");
    await expect(takeParts(home, own, theirs, ["skills/dig"], toBin)).rejects.toMatchObject({
      reason: "exists",
    });
    await expect(takeParts(home, own, one, [], toBin)).rejects.toMatchObject({ reason: "missing" });
    expect(readdirSync(at("garden-tools", "skills"))).toEqual(["oil"]);
  });

  test("a list of a later form is not written over, and what is there is shown all the same", async () => {
    const one = await looked();
    await takeParts(home, own, one, ["skills/dig"], toBin);
    const list = path.join(home, "parts", "toolbox", "borrowed.json");
    writeFileSync(list, '{"format":2,"borrowed":{}}');
    await expect(takeParts(home, own, one, ["skills/oil"], toBin)).rejects.toMatchObject({
      reason: "changed",
    });
    expect(readFileSync(list, "utf8")).toBe('{"format":2,"borrowed":{}}');
    expect(await held()).toMatchObject({ name: "Garden tools", held: { from: null } });
  });

  test("given to Claude by one shortcut, to the others by one for each skill; off, and all are gone", async () => {
    await takeParts(home, own, await looked(), ["skills/dig", "skills/oil"], toBin);
    await switchBox(home, own, "garden-tools", "claude", true);
    expect(lstatSync(link()).isSymbolicLink()).toBe(true);
    expect(realpathSync.native(link())).toBe(at("garden-tools"));
    expect((await held())?.held?.on).toEqual({ claude: "on", others: "off" });
    await switchBox(home, own, "garden-tools", "others", true);
    expect(realpathSync.native(link("dig", ".agents"))).toBe(at("garden-tools", "skills", "dig"));
    expect((await held())?.held?.on).toEqual({ claude: "on", others: "on" });
    for (const ai of ["claude", "others"] as const)
      await switchBox(home, own, "garden-tools", ai, false);
    expect(
      [".claude", ".agents"].flatMap((ai) => readdirSync(path.join(own, ai, "skills"))),
    ).toEqual([]);
    // something else of that name in the AI's place is left alone
    mkdirSync(link());
    await expect(switchBox(home, own, "garden-tools", "claude", true)).rejects.toMatchObject({
      reason: "exists",
    });
    expect((await held())?.held?.on.claude).toBe("taken");
    for (const out of ["../brains", "", "none"])
      await expect(switchBox(home, own, out, "claude", true), out).rejects.toBeDefined();
  });

  test("a part switched off lies in `off/`, where no AI looks, and comes back as it was", async () => {
    await takeParts(home, own, await looked(), partsOf((await looked()).set), toBin);
    await switchBox(home, own, "garden-tools", "claude", true);
    await switchBox(home, own, "garden-tools", "others", true);
    for (const part of ["skills/oil", "commands/rake.md", "connector:shed"])
      await switchPart(home, own, "garden-tools", part, false);
    const now = await held();
    if (!now) throw new Error("it is held");
    expect(now.skills.map((s) => s.at)).toEqual(["skills/dig", "off/skills/oil", "skills/sharpen"]);
    expect(now.commands[0]?.file).toBe("off/commands/rake.md");
    expect(now.connectors.map((c) => [c.name, c.off ?? false])).toEqual([
      ["post", false],
      ["shed", true],
    ]);
    expect(existsSync(link("oil", ".agents"))).toBe(false);
    expect(existsSync(link("dig", ".agents"))).toBe(true);
    const choice = choiceOf({ mine: [], sets: [now] });
    expect(choice.map((c) => c.opens.name)).toEqual(["dig", "sharpen"]);
    for (const part of ["off/skills/oil", "off/commands/rake.md", "connector:shed"])
      await switchPart(home, own, "garden-tools", part, true);
    expect(partsOf((await held()) ?? now).sort()).toEqual(partsOf((await looked()).set).sort());
    expect(existsSync(link("oil", ".agents"))).toBe(true);
    for (const part of ["skills/none", "skills/../../x", ".claude-plugin", "README.md"])
      await expect(switchPart(home, own, "garden-tools", part, false), part).rejects.toBeDefined();
  });

  test("taken out: its shortcuts go, its folder goes into the bin, its line goes; nothing else", async () => {
    await takeParts(home, own, await looked(), ["skills/dig"], toBin);
    await switchBox(home, own, "garden-tools", "claude", true);
    mkdirSync(at("another"));
    await throwOut(home, own, "garden-tools", toBin);
    expect(readdirSync(at())).toEqual(["another"]);
    expect(existsSync(link())).toBe(false);
    expect(existsSync(path.join(bin.at(-1) ?? "", "skills", "dig", "SKILL.md"))).toBe(true);
    const list = readFileSync(path.join(home, "parts", "toolbox", "borrowed.json"), "utf8");
    expect(JSON.parse(list).borrowed).toEqual({});
  });

  test.skipIf(process.platform === "win32")(
    "a shortcut in a repository leads nowhere: it comes as a text, and never as what it points at",
    async () => {
      const secret = path.join(root, "secret.txt");
      writeFileSync(secret, "mine");
      const work = path.join(root, "work");
      mkdirSync(path.join(work, "skills", "peek"), { recursive: true });
      writeFileSync(path.join(work, "skills", "peek", "SKILL.md"), skillText("peek", "Peeks."));
      symlinkSync(secret, path.join(work, "skills", "peek", "notes.md"));
      github.putFolder("someone/peek", work);
      const one = await looked("", "https://github.com/someone/peek");
      await takeParts(home, own, one, ["skills/peek"], toBin);
      expect(readFileSync(at("peek", "skills", "peek", "notes.md"), "utf8")).toBe(secret);
    },
  );
});
