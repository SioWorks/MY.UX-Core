// A MADE-UP CLAUDE, for the checks: it names the plugins that stand in `plugins.json` beside it, and
// switches one on or off there, as Claude's own program does with a person's. Like that one it names, too,
// every folder with a plugin's card in the place where skills lie, whoever put it or a shortcut to it there.

const { existsSync, readdirSync, readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const file = path.join(process.env.MADE_UP_CLAUDE, "plugins.json");
const plugins = JSON.parse(readFileSync(file, "utf8"));
const [, , of, does, id] = process.argv;
if (of !== "plugin") process.exit(2);
const skills = path.join(process.env.MADE_UP_CLAUDE, "..", ".claude", "skills");
const there = (existsSync(skills) ? readdirSync(skills) : []).filter((name) =>
  existsSync(path.join(skills, name, ".claude-plugin", "plugin.json")),
);
const named = there.map((name) => ({
  id: `${name}@skills-dir`,
  enabled: true,
  installPath: path.join(skills, name),
}));
if (does === "list") console.log(JSON.stringify([...plugins, ...named]));
else {
  const one = plugins.find((p) => p.id === id);
  if (!one) process.exit(1);
  one.enabled = does === "enable";
  writeFileSync(file, JSON.stringify(plugins));
}
