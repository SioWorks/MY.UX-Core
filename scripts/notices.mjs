// THE NOTICES every build carries: the libraries the built MY.UX holds — every
// one the program needs to run, not the tools that build it — each with its
// version, its licence and its own notice, as its licence asks of every copy.
// Read from what npm downloaded; written to out/NOTICES.md; never kept in the
// repository.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));

const held = Object.entries(lock.packages ?? {})
  .filter(([where, entry]) => where.startsWith("node_modules/") && !entry.dev)
  .map(([where, entry]) => ({
    where,
    name: where.slice(where.lastIndexOf("node_modules/") + "node_modules/".length),
    version: entry.version,
    licence: entry.license ?? "see its notice",
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** A library's own notice: the licence file it was published with. */
function noticeOf(where) {
  const folder = path.join(root, where);
  if (!existsSync(folder)) return null;
  const file = readdirSync(folder).find((name) => /^(licen[sc]e|copying|ofl)(\.|$)/i.test(name));
  return file ? readFileSync(path.join(folder, file), "utf8").trim() : null;
}

const parts = held.map(({ where, name, version, licence }) => {
  const notice = noticeOf(where);
  if (!notice) throw new Error(`${name} ${version}: no notice found in ${where}`);
  return `## ${name} ${version} — ${licence}\n\n\`\`\`\n${notice}\n\`\`\``;
});

const text = `# Notices\n\nMY.UX holds these libraries, each under its own licence. Their notices follow, as each licence asks.\n\n${parts.join("\n\n")}\n`;
mkdirSync(path.join(root, "out"), { recursive: true });
writeFileSync(path.join(root, "out", "NOTICES.md"), text);
console.log(`notices: ${held.length} libraries, out/NOTICES.md`);
