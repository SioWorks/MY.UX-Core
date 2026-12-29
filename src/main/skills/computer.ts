import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { type Plug, SKILL_AIS, type SkillAi, type SkillSet } from "../../shared/skills";
import { aroundIt, askProgram, programHere } from "../programs/programs";
import { skillsIn } from "./skill";

// WHAT LIES ON THIS COMPUTER FOR CLAUDE beside the person's own skills. Claude's own program names the
// plugins and switches them, as gh does for GitHub; the plugs set up here are read by their names
// alone, for the file that holds them holds keys as well. And what the Claude app noted of the
// person's account: which plugins are on there, the app's own skills, the connectors. That is the
// app's own record, in a form nobody promised: what is not found is not shown, and none of it is written.

/** Where to look: the person's own folder, and where programs keep theirs. A check looks in a scratch place, never in a person's. */
export type Places = { own: string; apps: string; bin?: string };

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const listOf = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : []);
const textAt = (v: Json, key: string) => (typeof v[key] === "string" ? (v[key] as string) : "");

/** A file of another program's, or null: not there, no JSON, or larger than anything of this kind. */
async function jsonOf(file: string, most = 20 * 1024 * 1024): Promise<unknown> {
  try {
    if ((await stat(file)).size > most) return null;
    return JSON.parse(await readFile(file, "utf8")) as unknown;
  } catch {
    return null;
  }
}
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

/** Where a plug leads on the net, for two to be known as the same; it never leaves the engine. */
const hostOf = (server: unknown): string | null => {
  const url = isObject(server) ? textAt(server, "url") : "";
  return URL.canParse(url) ? new URL(url).hostname : null;
};

/** What Claude keeps in mind on this computer, by its own notes: which plugs wait for a sign-in, how often it opened which skill. */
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

/** The plugs of the account as they are known in here: with where each leads. */
export type Connector = Plug & { host: string | null };

/** Which plugs stand for a word in a plugin's texts: its `CONNECTORS.md` says what `~~design tool` may be. */
export function placeholders(table: string, plugs: readonly string[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const line of table.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    const word = /^`(~~[^`]+)`$/.exec(cells[2] ?? "")?.[1];
    if (!word) continue;
    const named = (cells[3] ?? "").replace(/\([^)]*\)/g, "").split(",");
    const its = named.flatMap((n) =>
      plugs.filter((p) => p.toLowerCase() === n.trim().toLowerCase()),
    );
    if (its.length) found.set(word.toLowerCase(), its);
  }
  return found;
}

const plain = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** What a skill's text says of plugs: a word that stands for one, or a plug called by its name — "the Figma connector", "Vercel MCP". */
export function wantsIn(
  text: string,
  plugs: readonly string[],
  words: ReadonlyMap<string, string[]> = new Map(),
): string[][] {
  const lower = text.toLowerCase();
  const wants = [...words].filter(([word]) => lower.includes(word)).map(([, its]) => its);
  for (const plug of plugs)
    if (
      !wants.some((group) => group.includes(plug)) &&
      new RegExp(
        `\\b${plain(plug)}(?:'s)? (?:MCP|connector)\\b|mcp__(?:\\w+_)?${plain(plug)}__`,
        "i",
      ).test(text)
    )
      wants.push([plug]);
  return wants;
}

/** What a plugin's folder holds; `called` is the name Claude knows it by. */
async function inPlugin(
  folder: string,
  called: string,
  { waits, opened }: Minded,
  account: readonly Connector[],
): Promise<Pick<SkillSet, "skills" | "plugs" | "runs">> {
  const [hooks, mcp, table] = await Promise.all([
    jsonOf(path.join(folder, "hooks", "hooks.json")),
    jsonOf(path.join(folder, ".mcp.json")),
    readFile(path.join(folder, "CONNECTORS.md"), "utf8").catch(() => ""),
  ]);
  const events = isObject(hooks) && isObject(hooks.hooks) ? Object.values(hooks.hooks) : [];
  const servers = isObject(mcp) ? (isObject(mcp.mcpServers) ? mcp.mcpServers : mcp) : {};
  const plugs = Object.entries(servers).map(([name, server]) => {
    const host = hostOf(server);
    const isProgram = isObject(server) && textAt(server, "command") !== "";
    return {
      name,
      setUp:
        waits.has(`plugin:${called}:${name}`) || (!host && !isProgram) ? false : isProgram || null,
      through: account.find((c) => host && c.host === host)?.name ?? null,
    };
  });
  const names = plugs.map((p) => p.name);
  const words = placeholders(table, names);
  return {
    skills: await skillsIn(path.join(folder, "skills"), {
      wants: (text) => wantsIn(text, names, words),
      opened: (name) => opened?.(`${called}:${name}`) ?? null,
    }),
    plugs,
    runs: events.flatMap(listOf).reduce((n, one) => n + listOf(one.hooks).length, 0),
  };
}
const NO_MIND: Minded = { waits: new Set(), opened: null };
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
  account: readonly Connector[] = [],
): Promise<{ program: boolean; sets: SkillSet[] }> {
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
      async (p): Promise<SkillSet> => ({
        id: textAt(p, "id"),
        name: called(ownName(p)),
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

/** The plugs set up on this computer, by name, and whether they lead onto the net. */
export async function plugsHere({ own }: Places, { waits } = NO_MIND): Promise<Plug[]> {
  const kept = await jsonOf(path.join(own, ".claude.json"));
  const servers = isObject(kept) && isObject(kept.mcpServers) ? kept.mcpServers : {};
  return Object.entries(servers).map(([name, one]) => ({
    name,
    where: "computer",
    net: isObject(one) && typeof one.url === "string",
    setUp: !waits.has(name),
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

/** What of Claude's own large file belongs here, read again only once it was written: the plugs' names, and what was counted. */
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
  account: readonly Connector[] = [],
): Promise<SkillSet[]> {
  const claude = path.join(apps, "Claude");
  const sessions = path.join(claude, "local-agent-mode-sessions");
  const sets: SkillSet[] = [];
  const [own] = await under(path.join(sessions, "skills-plugin"), ANY, ANY, "skills");
  const { opened } = mind;
  const skills = own
    ? await skillsIn(own, {
        wants: () => [],
        opened: (name) => opened?.(`${APP_SKILLS}:${name}`) ?? null,
      })
    : [];
  if (skills.length)
    sets.push({
      id: "app",
      name: "Claude app",
      where: "account",
      kind: "app",
      enabled: true,
      skills,
      plugs: [],
      runs: 0,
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

/** The connectors of the account, as the app noted them last. Of a record only their names are taken, and it is let go of. */
export async function connectors({ apps }: Places): Promise<Connector[]> {
  const records = await under(
    path.join(apps, "Claude", "claude-code-sessions"),
    ANY,
    ANY,
    /^local_.*\.json$/,
  );
  for (const record of records.slice(0, RECORDS)) {
    const read = await jsonOf(record);
    const servers = listOf(isObject(read) ? read.remoteMcpServersConfig : null);
    const names = servers
      // the app's own inner ones have no number of the account
      .filter((s) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(textAt(s, "uuid")))
      .map((s) => [textAt(s, "name"), hostOf(s)] as const)
      .filter(([name]) => name);
    if (names.length)
      return [...new Map(names)].map(([name, host]) => ({
        name,
        where: "account",
        net: true,
        setUp: true,
        host,
      }));
  }
  return [];
}
