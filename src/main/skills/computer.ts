import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  type Ability,
  type Connector,
  SKILL_AIS,
  type SkillAi,
  type SkillSet,
} from "../../shared/skills";
import { aroundIt, askProgram, programHere } from "../programs/programs";
import { broughtIn, isObject, type Json, listOf, runsOf, textAt } from "./brought";
import { skillsIn } from "./skill";

// WHAT LIES ON THIS COMPUTER FOR CLAUDE beside the person's own skills. Claude's own program names the
// plugins and switches them, as gh does for GitHub; the connectors set up here are read by their names
// alone, for the file that holds them holds keys as well. And what the Claude app noted of the
// person's account: which plugins are on there, the app's own skills, the connectors. That is the
// app's own record, in a form nobody promised: what is not found is not shown, and none of it is written.

/** Where to look: the person's own folder, and where programs keep theirs. A check looks in a scratch place, never in a person's. */
export type Places = { own: string; apps: string; bin?: string };

/** A file of another program's, or null: not there, no JSON, or larger than anything of this kind. */
async function jsonOf(file: string, most = 20 * 1024 * 1024): Promise<unknown> {
  try {
    if ((await stat(file)).size > most) return null;
    return JSON.parse(await readFile(file, "utf8")) as unknown;
  } catch {
    return null;
  }
}
/** The same, as what it holds by name: nothing, where it is none. */
export async function objectOf(file: string): Promise<Json> {
  const read = await jsonOf(file);
  return isObject(read) ? read : {};
}
/** What a `.mcp.json` names: under `mcpServers`, or right there. */
export const serversIn = (read: Json): Json => (isObject(read.mcpServers) ? read.mcpServers : read);
/** The paths under a folder that take one name after another, `*` for any; the one changed last first. */
async function under(folder: string, ...names: (string | RegExp)[]): Promise<string[]> {
  let all = [folder];
  for (const name of names)
    all = (
      await Promise.all(
        all.map(async (dir) =>
          (
            await readdir(dir).catch((): string[] => [])
          )
            .filter((n) => (typeof name === "string" ? n === name : name.test(n)))
            .map((n) => path.join(dir, n)),
        ),
      )
    ).flat();
  const timed = await Promise.all(
    all.map(async (p) => ({ p, at: (await stat(p).catch(() => null))?.mtimeMs ?? 0 })),
  );
  return timed.sort((a, b) => b.at - a.at).map(({ p }) => p);
}
const ANY = /^[^.]/;

export async function aisHere({ own }: Places): Promise<SkillAi[]> {
  const isThere = async (...names: string[]) =>
    (await Promise.all(names.map((n) => stat(path.join(own, n)).catch(() => null)))).some(Boolean);
  const [claude, others] = await Promise.all([
    isThere(".claude"),
    isThere(".codex", ".gemini", ".agents"),
  ]);
  return SKILL_AIS.map((a) => a.id).filter((id) => (id === "claude" ? claude : others));
}

/** Where a connector leads on the net, for two to be known as the same; it never leaves the engine. */
const hostOf = (server: unknown): string | null => {
  const url = textAt(server, "url");
  return URL.canParse(url) ? new URL(url).hostname : null;
};

/** What Claude keeps in mind on this computer, by its own notes: which connectors wait for a sign-in, how often it opened which skill. */
export type Minded = { waits: Set<string>; opened: ((skill: string) => number) | null };
export async function minded({ own }: Places): Promise<Minded> {
  const [waiting, kept] = await Promise.all([
    jsonOf(path.join(own, ".claude", "mcp-needs-auth-cache.json")),
    jsonOf(path.join(own, ".claude.json")),
  ]);
  const counts = isObject(kept) && isObject(kept.skillUsage) ? kept.skillUsage : null;
  return {
    waits: new Set(isObject(waiting) ? Object.keys(waiting) : []),
    opened:
      counts &&
      ((skill) => {
        const one = counts[skill];
        return isObject(one) && typeof one.usageCount === "number" ? one.usageCount : 0;
      }),
  };
}

/** The connectors of the account as they are known in here: with where each leads, and what it can do. */
export type Known = Connector & { host: string | null; abilities: Ability[] };
/** What came together as it is known in here: with the folder its files are read from; `root`: where its card and its connectors stand, where that is another one. */
export type Placed = SkillSet & { folder: string; root?: string };

/** Which connectors stand for a word in a plugin's texts: its `CONNECTORS.md` says what `~~design tool` may be. */
export function placeholders(table: string, known: readonly string[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const line of table.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    const word = /^`(~~[^`]+)`$/.exec(cells[2] ?? "")?.[1];
    if (!word) continue;
    const named = (cells[3] ?? "").replace(/\([^)]*\)/g, "").split(",");
    const its = named.flatMap((n) =>
      known.filter((c) => c.toLowerCase() === n.trim().toLowerCase()),
    );
    if (its.length) found.set(word.toLowerCase(), its);
  }
  return found;
}

const plain = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** What a skill's text says of connectors: a word that stands for one, or one called by its name — "the Figma connector", "Vercel MCP". */
export function wantsIn(
  text: string,
  known: readonly string[],
  words: ReadonlyMap<string, string[]> = new Map(),
): string[][] {
  const lower = text.toLowerCase();
  const wants = [...words].filter(([word]) => lower.includes(word)).map(([, its]) => its);
  for (const name of known)
    if (
      !wants.some((group) => group.includes(name)) &&
      new RegExp(
        `\\b${plain(name)}(?:'s)? (?:MCP|connector)\\b|mcp__(?:\\w{1,64}_)?${plain(name)}__`,
        "i",
      ).test(text)
    )
      wants.push([name]);
  return wants;
}

/** What a plugin says of itself, at the top of its folder. */
const ABOUT = /^(?:readme|licen[cs]e|notice|connectors)(?:\.(?:md|txt))?$/i;

export type Inside = Pick<
  Placed,
  "folder" | "version" | "skills" | "connectors" | "commands" | "helpers" | "runs" | "about"
>;
/** What a plugin's folder holds; `called` is the name Claude knows it by. */
export async function inPlugin(
  folder: string,
  called: string,
  { waits, opened }: Minded,
  account: readonly Known[],
): Promise<Inside> {
  const [card, mcp, table] = await Promise.all([
    objectOf(path.join(folder, ".claude-plugin", "plugin.json")),
    objectOf(path.join(folder, ".mcp.json")),
    readFile(path.join(folder, "CONNECTORS.md"), "utf8").catch(() => ""),
  ]);
  const connectors = Object.entries(serversIn(mcp)).map(([name, server]) => {
    const host = hostOf(server);
    const isProgram = textAt(server, "command") !== "";
    return {
      name,
      setUp:
        waits.has(`plugin:${called}:${name}`) || (!host && !isProgram) ? false : isProgram || null,
      through: account.find((c) => host && c.host === host)?.name ?? null,
      calls: null,
    };
  });
  const names = connectors.map((c) => c.name);
  const words = placeholders(table, names);
  const [skills, commands, helpers, runs, top] = await Promise.all([
    skillsIn(path.join(folder, "skills"), {
      wants: (text) => wantsIn(text, names, words),
      opened: (name) => opened?.(`${called}:${name}`) ?? null,
      under: "skills",
    }),
    broughtIn(folder, card.commands, "commands"),
    broughtIn(folder, card.agents, "agents"),
    runsOf(folder, card, jsonOf),
    readdir(folder).catch((): string[] => []),
  ]);
  const about = top.filter((n) => ABOUT.test(n)).sort((a, b) => b.localeCompare(a));
  const version = textAt(card, "version") || null;
  return { folder, version, skills, connectors, commands, helpers, runs, about };
}
export const NO_MIND: Minded = { waits: new Set(), opened: null };
/** The name Claude knows the app's own skills by. */
const APP_SKILLS = "anthropic-skills";
/** A plugin's own name: "tools" of "tools@somewhere". */
const ownName = (p: Json) => textAt(p, "id").split("@")[0] ?? "";
const called = (name: string) =>
  name.replaceAll("-", " ").replace(/^\p{L}/u, (letter) => letter.toUpperCase());

/** Claude's own program: where programs lie, where its installer puts it, else the one the Claude app brought along, the newest. */
async function claudeProgram({ own, apps, bin }: Places): Promise<string | null> {
  if (bin) return (await stat(bin).catch(() => null)) ? bin : null;
  const known = await programHere("claude");
  if (known) return known;
  const name = process.platform === "win32" ? "claude.exe" : "claude";
  const [installed] = await under(path.join(own, ".local", "bin"), name);
  if (installed) return installed;
  const versions = await under(path.join(apps, "Claude", "claude-code"), /^\d+(\.\d+)+$/);
  const parts = (p: string) => path.basename(p).split(".").map(Number);
  versions.sort((a, b) => {
    const [x, y] = [parts(a), parts(b)];
    const i = x.findIndex((n, k) => n !== y[k]);
    return i < 0 ? 0 : (y[i] ?? 0) - (x[i] ?? 0);
  });
  const inside = ["claude.app", "Contents", "MacOS", "claude"];
  for (const version of versions)
    for (const way of [inside, [ANY, ...inside], ["claude.exe"], [ANY, "claude.exe"], ["claude"]]) {
      const [found] = await under(version, ...way);
      if (found && (await stat(found)).isFile()) return found;
    }
  return null;
}

const PATIENCE = 20_000;
const askClaude = (program: string, ...args: string[]) =>
  askProgram(program, args, { env: aroundIt({}), signal: AbortSignal.timeout(PATIENCE) });

/** The plugins installed on this computer, as Claude's own program names them; those it brings itself are left out. */
export async function pluginsHere(
  places: Places,
  mind: Minded = NO_MIND,
  account: readonly Known[] = [],
): Promise<{ program: boolean; sets: Placed[] }> {
  const program = await claudeProgram(places);
  if (!program) return { program: false, sets: [] };
  const asked = await askClaude(program, "plugin", "list", "--json").catch(() => null);
  let told: unknown = null;
  try {
    told = JSON.parse(asked?.out ?? "");
  } catch {
    return { program: false, sets: [] };
  }
  const listed = listOf(told).filter(
    (p) => textAt(p, "id") && !textAt(p, "id").endsWith("@builtin"),
  );
  const sets = await Promise.all(
    listed.map(
      async (p): Promise<Placed> => ({
        id: textAt(p, "id"),
        name: called(ownName(p)),
        called: ownName(p),
        where: "computer",
        kind: "plugin",
        enabled: p.enabled === true,
        ...(await inPlugin(textAt(p, "installPath"), ownName(p), mind, account)),
      }),
    ),
  );
  return { program: true, sets };
}

/** Switches a plugin of this computer; whether Claude's program did it. */
export async function switchPlugin(places: Places, id: string, on: boolean): Promise<boolean> {
  const { sets } = await pluginsHere(places);
  const program = await claudeProgram(places);
  // only one it named itself is handed back to it
  if (!program || !sets.some((s) => s.id === id)) return false;
  const done = await askClaude(program, "plugin", on ? "enable" : "disable", id).catch(() => null);
  return done?.code === 0;
}

/** The connectors set up on this computer, by name, and whether they lead onto the net. */
export async function connectorsHere({ own }: Places, { waits } = NO_MIND): Promise<Connector[]> {
  const kept = await jsonOf(path.join(own, ".claude.json"));
  const servers = isObject(kept) && isObject(kept.mcpServers) ? kept.mcpServers : {};
  return Object.entries(servers).map(([name, one]) => ({
    name,
    where: "computer",
    net: isObject(one) && typeof one.url === "string",
    setUp: !waits.has(name),
    // what one can do it says to Claude alone, and nobody notes it here
    can: null,
  }));
}

/** Where the Claude app notes the plugins of the account: the note written last. */
const noteOf = async ({ apps }: Pick<Places, "apps">) =>
  (await under(path.join(apps, "Claude", "plugin-list"), ANY, ANY, "plugins.json"))[0];

/** When it did so last. What was changed in the account since is not in it yet. */
export async function notedAt(places: Places): Promise<number | null> {
  const note = await noteOf(places);
  return note ? ((await stat(note).catch(() => null))?.mtimeMs ?? null) : null;
}

/** What of Claude's own large file belongs here, read again only once it was written: the connectors' names, and what was counted. */
let ownFile: { at: number; file: string; says: string } | null = null;
async function saysOf(file: string): Promise<string> {
  const at = (await stat(file).catch(() => null))?.mtimeMs ?? 0;
  if (ownFile?.at !== at || ownFile.file !== file) {
    const kept = await jsonOf(file);
    const { mcpServers, skillUsage } = isObject(kept) ? kept : {};
    const counts = isObject(skillUsage) ? skillUsage : {};
    const says = [
      isObject(mcpServers) ? Object.keys(mcpServers) : [],
      Object.entries(counts).map(([name, one]) => [name, isObject(one) ? one.usageCount : 0]),
    ];
    ownFile = { at, file, says: JSON.stringify(says) };
  }
  return ownFile.says;
}

/**
 * A mark of all that lies outside the home: another one once something of it changed. A few small files
 * are read for it, and none of what is in them is told; a note written anew with the same in it is no change.
 */
export async function markOf(places: Places): Promise<string> {
  const { own, apps } = places;
  const claude = path.join(own, ".claude");
  const [note, [names]] = await Promise.all([
    noteOf(places),
    under(path.join(apps, "Claude", "local-agent-mode-sessions"), ANY, ANY, "rpm", "manifest.json"),
  ]);
  const files = [
    note,
    names,
    path.join(claude, "settings.json"),
    path.join(claude, "mcp-needs-auth-cache.json"),
    path.join(claude, "plugins", "installed_plugins.json"),
  ];
  const says = await Promise.all([
    ...files.map((file) => (file ? readFile(file, "utf8").catch(() => "") : "")),
    ...SKILL_AIS.map(({ place }) =>
      readdir(path.join(own, ...place.split("/"))).then(
        (all) => all.sort().join("/"),
        () => "",
      ),
    ),
    aisHere(places).then(String),
    saysOf(path.join(own, ".claude.json")),
  ]);
  return createHash("sha256").update(JSON.stringify(says)).digest("hex");
}

/** The skills the Claude app brings, and the plugins switched on in the account. */
export async function accountSets(
  { apps }: Places,
  mind: Minded = NO_MIND,
  account: readonly Known[] = [],
): Promise<Placed[]> {
  const claude = path.join(apps, "Claude");
  const sessions = path.join(claude, "local-agent-mode-sessions");
  const sets: Placed[] = [];
  const [own] = await under(path.join(sessions, "skills-plugin"), ANY, ANY, "skills");
  const { opened } = mind;
  const skills = own
    ? await skillsIn(own, {
        wants: () => [],
        opened: (name) => opened?.(`${APP_SKILLS}:${name}`) ?? null,
      })
    : [];
  if (own && skills.length)
    sets.push({
      id: "app",
      name: "Claude app",
      called: APP_SKILLS,
      where: "account",
      kind: "app",
      enabled: true,
      folder: own,
      version: null,
      skills,
      connectors: [],
      commands: [],
      helpers: [],
      runs: [],
      about: [],
    });
  const list = await noteOf({ apps });
  const [names] = await under(sessions, ANY, ANY, "rpm", "manifest.json");
  const [told, manifest] = [list && (await jsonOf(list)), names && (await jsonOf(names))];
  const shown = new Map(
    listOf(isObject(manifest) ? manifest.plugins : []).map((p) => [
      textAt(p, "id"),
      textAt(p, "displayName"),
    ]),
  );
  for (const p of listOf(isObject(told) ? told.plugins : [])) {
    const folder = textAt(p, "installPath");
    if (!folder) continue;
    const card = await jsonOf(path.join(folder, ".claude-plugin", "plugin.json"));
    const known = isObject(card) ? textAt(card, "name") : "";
    const name = shown.get(textAt(p, "id")) || called(known);
    if (!name) continue;
    sets.push({
      id: textAt(p, "id"),
      name,
      called: known,
      where: "account",
      kind: "plugin",
      enabled: p.enabled === true,
      ...(await inPlugin(folder, known, mind, account)),
    });
  }
  return sets;
}

/** How many of the app's records are looked through for the connectors. */
const RECORDS = 4;

/** The most that is kept of what one thing a connector can do says of itself. */
const MOST_SAID = 4000;
function abilitiesOf(server: Json): Ability[] {
  return listOf(server.tools)
    .filter((t) => textAt(t, "name"))
    .map((tool) => {
      const says = isObject(tool.annotations) ? tool.annotations.readOnlyHint : null;
      return {
        name: textAt(tool, "name"),
        line: textAt(tool, "description").trim().slice(0, MOST_SAID),
        looks: typeof says === "boolean" ? says : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The connectors of the account, as the app noted them last. Of a record only their names and what they can do is taken, and it is let go of. */
export async function accountConnectors({ apps }: Places): Promise<Known[]> {
  const records = await under(
    path.join(apps, "Claude", "claude-code-sessions"),
    ANY,
    ANY,
    /^local_.*\.json$/,
  );
  for (const record of records.slice(0, RECORDS)) {
    const read = await jsonOf(record);
    const servers = listOf(isObject(read) ? read.remoteMcpServersConfig : null)
      // the app's own inner ones have no number of the account
      .filter((s) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(textAt(s, "uuid")) && textAt(s, "name"));
    const byName = new Map(servers.map((s) => [textAt(s, "name"), s]));
    if (byName.size)
      return [...byName].map(([name, server]) => {
        const abilities = abilitiesOf(server);
        return {
          name,
          where: "account",
          net: true,
          setUp: true,
          can: Array.isArray(server.tools) ? abilities.length : null,
          host: hostOf(server),
          abilities,
        };
      });
  }
  return [];
}
