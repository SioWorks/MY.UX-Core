import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// A MADE-UP COMPUTER for the checks of the toolbox: the hidden folder Claude keeps its own in, its
// program with one plugin, a connector set up with a key in it, and what the Claude app noted of an
// account. All of it in a scratch folder; no check looks at a person's.

/** What stands beside a connector's name in Claude's own file: it may never leave the engine. */
export const HIDDEN_KEY = "made-up-and-never-shown";

/** Where a plugin lies, as it writes it itself. */
const ROOT = "$".concat("{CLAUDE_PLUGIN_ROOT}");

const write = (file: string, text: string | object) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof text === "string" ? text : JSON.stringify(text));
};
export const skillText = (name: string, line: string, body = "") =>
  `---\nname: ${name}\ndescription: ${line}\n---\n\n${body}`;

export const WATER = skillText(
  "water-the-beds",
  'Waters the beds, the dry ones first. Use it when I say "water the beds". Not for the lawn.',
  [
    "# Water the beds",
    "",
    "1. **Look at the soil** in every bed. See `BEDS.md`.",
    "2. **The south wall first.** It dries out soonest.",
    "",
    "   ```sh",
    "   node scripts/rain.mjs",
    "   ```",
    "3. **Write it down** in `Plan.md`.",
    "",
  ].join("\n"),
);

/** One skill in a home, with a file and a helper beside it. */
export function waterTheBeds(home: string): void {
  const folder = path.join(home, "skills", "water-the-beds");
  write(path.join(folder, "SKILL.md"), WATER);
  write(path.join(folder, "BEDS.md"), "# Beds\n");
  write(path.join(folder, "scripts", "rain.mjs"), "// how much rain fell\n");
}

export function madeUpComputer(root: string): { places: string; bin: string } {
  const places = path.join(root, "places");
  const bin = path.join(places, "bin");
  const claude = path.join(places, "apps", "Claude");
  mkdirSync(path.join(places, ".claude"), { recursive: true });
  write(path.join(places, ".claude.json"), {
    mcpServers: {
      weather: { type: "http", url: "https://weather.invalid", headers: { key: HIDDEN_KEY } },
      almanac: { command: "almanac", env: { KEY: HIDDEN_KEY } },
    },
    // what Claude counted: one of the plugin's was opened, and one of nobody's here
    skillUsage: { "garden-tools:oil": { usageCount: 3 }, elsewhere: { usageCount: 1 } },
  });
  // and which connectors wait for a sign-in
  write(path.join(places, ".claude", "mcp-needs-auth-cache.json"), {
    "plugin:garden-tools:shed": { id: HIDDEN_KEY },
  });

  // Claude's own program, and the plugin it knows of: two skills, a command, a helper, connectors, and
  // two programs it runs; beside them a file it does not speak of
  const tools = path.join(places, "tools");
  write(
    path.join(tools, "skills", "sharpen", "SKILL.md"),
    skillText("sharpen", "Sharpens it.", "Look it up in `~~the notebook`.\n"),
  );
  write(path.join(tools, "skills", "oil", "SKILL.md"), skillText("oil", "Oils the handles."));
  write(path.join(tools, ".mcp.json"), {
    mcpServers: {
      shed: { url: "https://shed.invalid" },
      post: { url: "https://mail.invalid/all" },
      paper: { url: "" },
    },
  });
  write(
    path.join(tools, "CONNECTORS.md"),
    "| Category | Placeholder | Included servers |\n|---|---|---|\n| Notebook | `~~the notebook` | Shed, Paper (the old one) |\n",
  );
  write(path.join(tools, "hooks", "hooks.json"), {
    hooks: {
      SessionStart: [
        {
          hooks: [
            { type: "command", command: `node "${ROOT}/hooks/look.mjs" --all` },
            { type: "command", command: "true" },
          ],
        },
      ],
      PostToolUse: [
        {
          matcher: "Skill",
          hooks: [{ type: "command", command: `node ${ROOT}/hooks/look.mjs` }],
        },
      ],
    },
  });
  write(path.join(tools, "hooks", "look.mjs"), "// looks at the beds\n");
  write(path.join(tools, ".claude-plugin", "plugin.json"), {
    name: "garden-tools",
    version: "1.2.0",
    commands: ["./commands/rake.md", "../out.md"],
  });
  write(path.join(tools, "commands", "rake.md"), skillText("", "Rakes.", "# Rake\n\nSlowly.\n"));
  write(path.join(tools, "commands", "_how.md"), "for its makers");
  write(path.join(tools, "agents", "gardener.md"), skillText("gardener", "Knows it all."));
  write(path.join(tools, "README.md"), "# Garden tools\n");
  write(path.join(tools, "notes.md"), HIDDEN_KEY);
  write(path.join(tools, "skills", "oil", "OILS.md"), "# Oils\n");
  write(path.join(bin, process.platform === "win32" ? "claude.exe" : "claude"), "");
  write(path.join(bin, "plugins.json"), [
    { id: "garden-tools@made-up", enabled: true, installPath: tools },
    { id: "inner@builtin", enabled: true, installPath: tools },
  ]);

  // what the app noted: its own skills, a plugin of the account, the connectors
  const sessions = path.join(claude, "local-agent-mode-sessions");
  write(
    path.join(sessions, "skills-plugin", "a", "b", "skills", "letters", "SKILL.md"),
    skillText("letters", ">\n  Writes letters,\n  long ones too."),
  );
  const seeds = path.join(sessions, "a", "b", "rpm", "plugin_1");
  write(path.join(seeds, "skills", "sow", "SKILL.md"), skillText("sow", "Sows."));
  write(path.join(seeds, ".claude-plugin", "plugin.json"), { name: "seed-box" });
  write(path.join(sessions, "a", "b", "rpm", "manifest.json"), {
    plugins: [{ id: "p1", displayName: "Seeds" }],
  });
  write(path.join(claude, "plugin-list", "a", "b", "plugins.json"), {
    plugins: [{ id: "p1", name: "p1", enabled: true, installPath: seeds }],
  });
  write(path.join(claude, "claude-code-sessions", "a", "b", "local_1.json"), {
    remoteMcpServersConfig: [
      {
        name: "Mail",
        uuid: "0a1b2c3d-0000-4000-8000-000000000000",
        url: "https://mail.invalid/mcp",
        key: HIDDEN_KEY,
        tools: [
          { name: "send_mail", description: "Sends it.", annotations: { readOnlyHint: false } },
          { name: "find_mail", description: "Finds it.", annotations: { readOnlyHint: true } },
          { name: "count" },
        ],
      },
      { name: "inner", uuid: "inner" },
    ],
  });
  return { places, bin };
}
