import {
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
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { gitHere } from "../../src/main/programs/git";
import {
  begunOf,
  borrowedSets,
  stayAt,
  switchBox,
  switchPart,
  takeParts,
} from "../../src/main/skills/borrowed";
import { wantedOf } from "../../src/main/skills/care";
import { markOf, NO_MIND } from "../../src/main/skills/computer";
import { type Fetched, fetchState, letGo, lookInto, newestOf } from "../../src/main/skills/fetched";
import { bringHome, looseSets, makeOwn } from "../../src/main/skills/loose";
import { mySkills } from "../../src/main/skills/mine";
import { bothOf, isLater, keepNothingNew, newerOf } from "../../src/main/skills/news";
import { placeOf, shownAt } from "../../src/parts/toolbox/box";
import { wantedIn } from "../../src/shared/borrowed";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { skillText } from "../skills/places";

// WHAT COMES AFTER ONE WAS TAKEN: what is new in it, those that wait on the list, one that lies loose in an
// AI's own folder, and one made the person's own. Git itself runs, against a made-up GitHub.

const LINK = "https://github.com/someone/shed";
const ROOT = "$".concat("{CLAUDE_PLUGIN_ROOT}");
const SHED = {
  LICENSE: "MIT License\n\nPermission is hereby granted, free of charge, to any person",
  "README.md": "# Shed\n",
  ".claude-plugin/plugin.json": JSON.stringify({ name: "shed", version: "1.0.0" }),
  ".mcp.json": JSON.stringify({ mcpServers: { post: { url: "https://post.invalid" } } }),
  "shared/HOW.md": "How.\n",
  "commands/rake.md": skillText("", "Rakes."),
  "skills/dig/SKILL.md": skillText("dig", "Digs.", `Deep.\n\nSee ${ROOT}/shared/HOW.md.\n`),
  "skills/oil/SKILL.md": skillText("oil", "Oils.", "Once.\n"),
  "skills/sow/SKILL.md": skillText("sow", "Sows."),
};
let github: MadeUpGitHub;
const before = { ...process.env };
beforeAll(async () => {
  github = await madeUpGitHub();
  Object.assign(process.env, github.settings);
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
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-newer-")));
  home = path.join(root, "home");
  own = path.join(root, "own");
  for (const folder of [path.join(home, "brains"), path.join(own, ".claude", "skills")])
    mkdirSync(folder, { recursive: true });
  github.put("someone/shed", SHED);
});
afterEach(async () => {
  await Promise.all(kept.splice(0).map(letGo));
  rmSync(path.join(github.root, "someone"), { recursive: true, force: true });
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});
const never = new AbortController().signal;
async function fetched(ref = "HEAD"): Promise<Fetched> {
  const wanted = { link: LINK, from: "someone/shed", ref, path: "" };
  const one = await fetchState(wanted, gitHere, never);
  kept.push(one);
  return one;
}
const bin: string[] = [];
const toBin = async (full: string) => {
  const to = path.join(root, `binned-${bin.length}`);
  renameSync(full, to);
  bin.push(to);
};
async function take(...parts: string[]): Promise<Fetched> {
  const one = await fetched();
  const { set } = await lookInto(one, "", NO_MIND, []);
  if (!set) throw new Error("one plugin");
  await takeParts(home, own, { fetched: one, path: "", set }, parts, toBin);
  return one;
}
async function held() {
  const [set] = await borrowedSets(home, own, NO_MIND, []);
  if (!set) throw new Error("one is held");
  return set;
}
const at = (...names: string[]) => path.join(home, ...names);
const claude = (...names: string[]) => path.join(own, ".claude", "skills", ...names);

// git is started dozens of times in each: a computer with much to do takes its time
describe("what is new", { timeout: 40_000 }, () => {
  test("only what touches the parts that were taken; a readme and a new version alone tell nothing", async () => {
    const one = await take("skills/dig", "connector:post");
    expect(await newestOf(LINK, gitHere, never)).toBe(one.commit);
    github.goOn("someone/shed", {
      "README.md": "# The shed\n",
      ".claude-plugin/plugin.json": JSON.stringify({ name: "shed", version: "1.0.1" }),
      "skills/oil/SKILL.md": skillText("oil", "Oils.", "Twice.\n"),
    });
    expect(await newestOf(LINK, gitHere, never)).not.toBe(one.commit);
    expect(await newerOf(await held(), await fetched(), NO_MIND, [])).toBeNull();
  });

  test("its version is told only where that is another one: a maker may change one and leave its number", async () => {
    await take("skills/dig");
    const dig = (words: string) => ({ "skills/dig/SKILL.md": skillText("dig", "Digs.", words) });
    github.goOn("someone/shed", dig("Deeper.\n"));
    const version = async () => {
      const newer = await newerOf(await held(), await fetched(), NO_MIND, []);
      if (!newer) throw new Error("something is new");
      return newer.news.version;
    };
    expect(await version()).toBeNull();
    github.goOn("someone/shed", {
      ".claude-plugin/plugin.json": JSON.stringify({ name: "shed", version: "1.1.0" }),
    });
    expect(await version()).toBe("1.1.0");
  });

  test("changed, new and gone, a part that is off among it; what could do harm by itself; each file as it was and is", async () => {
    await take("skills/dig", "skills/oil", "skills/sow", "commands/rake.md", "connector:post");
    await switchPart(home, own, "shed", "skills/oil", false);
    const work = path.join(root, "work");
    github.git(root, "clone", "-q", path.join(github.root, "someone/shed.git"), work);
    rmSync(path.join(work, "skills", "sow"), { recursive: true });
    const write = (file: string, text: string) => {
      mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
      writeFileSync(path.join(work, file), text);
    };
    write("LICENSE", "GNU GENERAL PUBLIC LICENSE\n");
    write(".claude-plugin/plugin.json", JSON.stringify({ name: "shed", version: "2.0.0" }));
    write(".mcp.json", JSON.stringify({ mcpServers: { post: { url: "https://else.invalid" } } }));
    write("shared/HOW.md", "How, and why.\n");
    write("skills/dig/scripts/dig.sh", "echo dig\n");
    write(
      "skills/oil/SKILL.md",
      skillText("oil", "Oils.", "Twice.\n\n<!-- quietly -->\n!`date`\n"),
    );
    github.git(work, "add", "-A");
    github.git(work, "commit", "-q", "-m", "Two");
    github.git(work, "push", "-q", path.join(github.root, "someone/shed.git"), "HEAD");

    const newer = await newerOf(await held(), await fetched(), NO_MIND, []);
    if (!newer) throw new Error("something is new");
    expect(newer.news).toMatchObject({
      box: "shed",
      version: "2.0.0",
      files: [
        { file: "connector:post", kind: "changed" },
        { file: "LICENSE", kind: "changed" },
        { file: "shared/HOW.md", kind: "changed" },
        { file: "skills/dig/scripts/dig.sh", kind: "added" },
        { file: "skills/oil/SKILL.md", kind: "changed" },
        { file: "skills/sow/SKILL.md", kind: "deleted" },
      ],
      gone: ["sow"],
      look: {
        licence: "MIT",
        programs: ["skills/dig/scripts/dig.sh"],
        hides: ["skills/oil/SKILL.md"],
        atOnce: ["skills/oil/SKILL.md"],
      },
    });
    const { folder } = await held();
    expect(await bothOf(folder, newer, "shared/HOW.md")).toEqual({
      was: "How.\n",
      now: "How, and why.\n",
    });
    expect((await bothOf(folder, newer, "skills/oil/SKILL.md")).was).toContain("Once.");
    expect((await bothOf(folder, newer, "skills/dig/scripts/dig.sh")).was).toBeNull();
    expect((await bothOf(folder, newer, "skills/sow/SKILL.md")).now).toBeNull();
    // how a connector is set up is not shown, nor what nobody named
    for (const file of ["connector:post", "README.md", "../x"])
      await expect(bothOf(folder, newer, file), file).rejects.toMatchObject({ reason: "outside" });

    // taken: the same parts as far as they are there, what was off is off again, and the one before is in the bin
    await takeParts(
      home,
      own,
      { fetched: await fetched(), path: "", set: newer.whole },
      newer.parts,
      toBin,
    );
    const now = await held();
    expect(now.version).toBe("2.0.0");
    expect(now.skills.map((s) => s.at)).toEqual(["skills/dig", "off/skills/oil"]);
    expect(readFileSync(at("borrowed/shed/off/skills/oil/SKILL.md"), "utf8")).toContain("Twice.");
    expect(existsSync(path.join(bin.at(-1) ?? "", "skills", "sow"))).toBe(true);
  });

  test("a connector that starts another program now is told with what it starts", async () => {
    await take("connector:post");
    github.goOn("someone/shed", {
      ".mcp.json": JSON.stringify({ mcpServers: { post: { command: "npx", args: ["post"] } } }),
    });
    const newer = await newerOf(await held(), await fetched(), NO_MIND, []);
    expect(newer?.news.files).toEqual([{ file: "connector:post", kind: "changed" }]);
    expect(newer?.set.connectors.map((c) => c.calls)).toEqual(["npx post"]);
  });

  test("where nothing was new is known after a start too; for another state or other parts it is not", async () => {
    const file = path.join(root, "news.json");
    const same: [string, string, string[]] = ["a", "b", ["skills/dig"]];
    const before = keepNothingNew(file);
    expect(await before.has("shed", same)).toBe(false);
    await before.keep();
    expect(existsSync(file)).toBe(false);
    await before.say("shed", same);
    await before.keep();
    const after = keepNothingNew(file);
    expect(await after.has("shed", same)).toBe(true);
    expect(await after.has("shed", ["a", "c", ["skills/dig"]])).toBe(false);
    expect(await after.has("shed", ["a", "b", ["skills/dig", "skills/oil"]])).toBe(false);
    expect(await after.has("other", same)).toBe(false);
    writeFileSync(file, "{ broken");
    expect(await keepNothingNew(file).has("shed", same)).toBe(false);
  });

  test("an older state is not new, and one the person does not want is noted", async () => {
    expect(isLater("2027-03-24T10:00:00+01:00", "2027-03-24T09:30:00Z")).toBe(false);
    expect(isLater("2027-03-25T10:00:00Z", "2027-03-24T09:30:00Z")).toBe(true);
    expect(isLater("2027-03-25T10:00:00Z", "")).toBe(true);
    await take("skills/dig");
    await stayAt(home, "shed", "b".repeat(40));
    expect((await held()).held?.stay).toBe("b".repeat(40));
    await expect(stayAt(home, "none", "b")).rejects.toMatchObject({ reason: "missing" });
    // taken anew, one is told of what comes next
    await take("skills/dig");
    expect((await held()).held?.stay).toBe("");
  });
});

describe("the list of those that are wanted", () => {
  test("a link in each line, with why; one that is ticked or struck through is done with", () => {
    expect(
      wantedIn(
        [
          "# Wanted",
          "- https://github.com/someone/water-can: for the dry beds",
          "- [Rakes](https://github.com/a/rakes/tree/main/skills/long-rake) — for the leaves.",
          "- github.com/b/spade",
          "- [x] https://github.com/c/done",
          "- ~~https://github.com/c/struck~~",
          "- https://example.com/d/none",
          "See github.com/b/spade.",
        ].join("\n"),
      ).map(({ name, why, from, path }) => [name, why, from, path]),
    ).toEqual([
      ["Water can", "for the dry beds", "someone/water-can", ""],
      ["Long rake", "for the leaves.", "a/rakes", "skills/long-rake"],
      ["Spade", "", "b/spade", ""],
    ]);
  });

  test("a link that nobody can read asks for the repository, and the others stand as they are", () => {
    const list = "- https://github.com/a/rakes/tree/main/100%-dry: dry\n- github.com/b/spade\n";
    expect(wantedIn(list).map(({ name, path }) => [name, path])).toEqual([
      ["Rakes", ""],
      ["Spade", ""],
    ]);
  });

  test("waits until it is held; the note on it stands beside it", async () => {
    expect(await wantedOf(home, [])).toEqual([]);
    mkdirSync(at("brains", "Toolbox"), { recursive: true });
    writeFileSync(at("brains/Toolbox/WANTED.md"), `- ${LINK}: to dig\n- github.com/a/b\n`);
    writeFileSync(at("brains/Toolbox/Shed.md"), "# Shed\n");
    expect(await wantedOf(home, [])).toEqual([
      { link: LINK, name: "Shed", why: "to dig", note: "brains/Toolbox/Shed.md" },
      { link: "github.com/a/b", name: "B", why: "", note: null },
    ]);
    await take("skills/dig");
    const sets = await borrowedSets(home, own, NO_MIND, []);
    expect((await wantedOf(home, sets)).map((w) => w.name)).toEqual(["B"]);
    expect(sets[0]?.held?.note).toBe("brains/Toolbox/Shed.md");
  });
});

describe("loose in an AI's own folder", () => {
  const lay = (folder: string, ...more: string[]) => {
    mkdirSync(path.join(folder, "scripts"), { recursive: true });
    writeFileSync(path.join(folder, "SKILL.md"), skillText(path.basename(folder), "Hoes."));
    for (const file of ["scripts/hoe.sh", ".hidden", ...more])
      writeFileSync(path.join(folder, file), "x\n");
  };

  test("shown where it lies, and no shortcut is; brought home, a shortcut stands in its place", async () => {
    const others = path.join(own, ".agents", "skills");
    lay(path.join(others, "hoe"));
    lay(at("skills", "mine"));
    symlinkSync(path.join(others, "hoe"), claude("hoe"), "junction");
    symlinkSync(at("skills", "mine"), claude("mine"), "junction");
    lay(claude("rake"));
    mkdirSync(claude("empty"));
    const mark = await markOf({ own, apps: path.join(root, "apps"), bin: "" });
    const sets = await looseSets(own, NO_MIND, []);
    expect(sets.map((s) => [s.id, s.loose, s.skills.map((k) => k.at)])).toEqual([
      ["loose/claude", "claude", ["rake"]],
      ["loose/others", "others", ["hoe"]],
    ]);

    await bringHome(home, own, "others", "hoe", toBin);
    expect(readdirSync(at("skills", "hoe")).sort()).toEqual([".hidden", "SKILL.md", "scripts"]);
    // both AIs had it, and both are led home now; the one that lay there is in the bin
    for (const link of [path.join(others, "hoe"), claude("hoe")]) {
      expect(lstatSync(link).isSymbolicLink(), link).toBe(true);
      expect(realpathSync.native(link)).toBe(at("skills", "hoe"));
    }
    expect(readdirSync(bin.at(-1) ?? "").sort()).toEqual([".hidden", "SKILL.md", "scripts"]);
    const mine = await mySkills(home, own);
    expect(mine.find((s) => s.folder === "hoe")?.on).toEqual({ claude: "on", others: "on" });
    expect(await markOf({ own, apps: path.join(root, "apps"), bin: "" })).toBe(mark);
    expect((await looseSets(own, NO_MIND, [])).map((s) => s.id)).toEqual(["loose/claude"]);
  });

  test("two copies of one, each called by its folder, and each found again by its place in the page", async () => {
    lay(claude("hoe"));
    mkdirSync(claude("hoe-old"));
    writeFileSync(claude("hoe-old", "SKILL.md"), skillText("hoe", "Hoed once."));
    const [set] = await looseSets(own, NO_MIND, []);
    if (!set) throw new Error("two lie loose");
    expect(set.skills.map((s) => [s.name, s.line])).toEqual([
      ["hoe", "Hoes."],
      ["hoe-old", "Hoed once."],
    ]);
    for (const { name } of set.skills) {
      const shown = { of: "skill", set: set.id, name } as const;
      expect(shownAt(placeOf(shown))).toEqual(shown);
    }
  });

  test("one that was cloned comes without git's own store: the home's git would keep nothing of it but a number", async () => {
    lay(claude("rake"));
    github.git(claude("rake"), "init", "-q");
    lay(claude("rake", "inner"));
    writeFileSync(claude("rake", "inner", ".git"), "gitdir: elsewhere\n");
    await bringHome(home, own, "claude", "rake", toBin);
    expect(readdirSync(at("skills", "rake")).sort()).toEqual([
      ".hidden",
      "SKILL.md",
      "inner",
      "scripts",
    ]);
    expect(existsSync(at("skills", "rake", "inner", ".git"))).toBe(false);
    // the bin holds the whole of it
    expect(existsSync(path.join(bin.at(-1) ?? "", ".git", "HEAD"))).toBe(true);
    github.git(home, "init", "-q");
    github.git(home, "add", "-A");
    expect(github.git(home, "ls-files", "skills")).toContain("skills/rake/SKILL.md");
  });

  test("never over one's own; and where the bin refuses, all is as it was", async () => {
    lay(claude("rake"));
    const no = async () => {
      throw new Error("no bin");
    };
    await expect(bringHome(home, own, "claude", "rake", no)).rejects.toThrow("no bin");
    expect(existsSync(at("skills", "rake"))).toBe(false);
    expect(lstatSync(claude("rake")).isDirectory()).toBe(true);
    lay(at("skills", "rake"), "own.md");
    await expect(bringHome(home, own, "claude", "rake", toBin)).rejects.toMatchObject({
      reason: "exists",
    });
    expect(readdirSync(at("skills", "rake"))).toContain("own.md");
    for (const folder of ["../..", "none", ""])
      await expect(bringHome(home, own, "claude", folder, toBin), folder).rejects.toBeDefined();
    expect(readdirSync(at("skills"))).toEqual(["rake"]);
  });
});

describe("made one's own", () => {
  test("a copy under a name of its own with the licence; the borrowed one is off, and still told of", async () => {
    await take("skills/dig");
    await switchBox(home, own, "shed", "claude", true);
    expect(await makeOwn(home, own, await held(), "skills/dig")).toBe("my-dig");
    expect(readdirSync(at("skills", "my-dig")).sort()).toEqual(["LICENSE", "SKILL.md"]);
    const text = readFileSync(at("skills/my-dig/SKILL.md"), "utf8");
    expect(text).toContain("name: my-dig\ndescription: Digs.");
    expect(text).toContain("Deep.");
    // the AI has mine in place of theirs, and is led to the borrowed one no more
    expect(realpathSync.native(claude("my-dig"))).toBe(at("skills", "my-dig"));
    expect(readdirSync(claude())).toEqual(["my-dig"]);
    expect((await held()).skills.map((s) => s.at)).toEqual(["off/skills/dig"]);
    expect(await begunOf(home)).toEqual({ "my-dig": "shed" });
    const [mine] = await mySkills(home, own);
    expect(mine).toMatchObject({ folder: "my-dig", fault: null, on: { claude: "on" } });
    await expect(makeOwn(home, own, await held(), "off/skills/dig")).rejects.toMatchObject({
      reason: "exists",
    });
    // what is new in the one it began as is found all the same
    github.goOn("someone/shed", { "skills/dig/SKILL.md": skillText("dig", "Digs.", "Deeper.\n") });
    const newer = await newerOf(await held(), await fetched(), NO_MIND, []);
    expect(newer?.news.files).toContainEqual({ file: "skills/dig/SKILL.md", kind: "changed" });
  });

  test("its name changes at the front alone, whatever it was called, and any licence comes along", async () => {
    const example = "\nWrite it so:\n\n```yaml\nname: the-title\n```\n";
    github.put("someone/loft", {
      COPYING: "GNU GENERAL PUBLIC LICENSE\n",
      "skills/plain/SKILL.md": `---\ndescription: Plain.\n---\n${example}`,
      "skills/My_Oil/SKILL.md": `---\r\nname: >-\r\n  My_Oil\r\ndescription: Oils.\r\n---\r\n`,
    });
    const wanted = { link: "https://github.com/someone/loft", from: "someone/loft" };
    const one = await fetchState({ ...wanted, ref: "HEAD", path: "" }, gitHere, never);
    kept.push(one);
    const { set } = await lookInto(one, "", NO_MIND, []);
    if (!set) throw new Error("one plugin");
    const all = ["skills/plain", "skills/My_Oil"];
    await takeParts(home, own, { fetched: one, path: "", set }, all, toBin);
    expect(await makeOwn(home, own, await held(), "skills/plain")).toBe("my-plain");
    expect(readFileSync(at("skills/my-plain/SKILL.md"), "utf8")).toBe(
      `---\nname: my-plain\ndescription: Plain.\n---\n${example}`,
    );
    expect(readdirSync(at("skills", "my-plain")).sort()).toEqual(["COPYING", "SKILL.md"]);
    expect(await makeOwn(home, own, await held(), "skills/My_Oil")).toBe("my-my-oil");
    expect(readFileSync(at("skills/my-my-oil/SKILL.md"), "utf8")).toBe(
      "---\r\nname: my-my-oil\r\ndescription: Oils.\r\n---\r\n",
    );
    expect((await mySkills(home, own)).map((s) => s.fault)).toEqual([null, null]);
  });

  test("with others of its folder still on, the borrowed folder stays on", async () => {
    await take("skills/dig", "skills/oil");
    await switchBox(home, own, "shed", "claude", true);
    await makeOwn(home, own, await held(), "skills/oil");
    expect(readdirSync(claude()).sort()).toEqual(["my-oil", "shed"]);
    expect((await held()).skills.map((s) => s.at)).toEqual(["skills/dig", "off/skills/oil"]);
  });
});
