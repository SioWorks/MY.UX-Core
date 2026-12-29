// A MADE-UP CLAUDE, for the checks: it names the plugins that stand in `plugins.json` beside it, and
// switches one on or off there, as Claude's own program does with a person's.

const { readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const file = path.join(process.env.MADE_UP_CLAUDE, "plugins.json");
const plugins = JSON.parse(readFileSync(file, "utf8"));
const [, , of, does, id] = process.argv;
if (of !== "plugin") process.exit(2);
if (does === "list") console.log(JSON.stringify(plugins));
else {
  const one = plugins.find((p) => p.id === id);
  if (!one) process.exit(1);
  one.enabled = does === "enable";
  writeFileSync(file, JSON.stringify(plugins));
}
