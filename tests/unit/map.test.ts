import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// THE MAP HOLDS: what the notes name is there, and the engine's folders lean on each other only as
// docs/the-code.md says.

const root = path.join(import.meta.dirname, "..", "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

const NOTES = [
  "AGENTS.md",
  "README.md",
  ...readdirSync(path.join(root, "docs"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `docs/${f}`),
];

describe("the notes about the code", () => {
  it.each(NOTES)("%s names no file that is not there", (note) => {
    const named = read(note).matchAll(/`((?:src|tests|scripts|docs|palettes)\/[\w./-]+)`/g);
    const gone = [...new Set([...named].map((m) => m[1] ?? ""))].filter(
      (file) => !existsSync(path.join(root, file)),
    );
    expect(gone).toEqual([]);
  });
});

/** What each folder of the engine may take from, itself aside. */
const LEANS: Record<string, string[]> = {
  disk: [],
  programs: [],
  notes: ["disk"],
  home: ["disk", "notes"],
  itself: ["disk", "programs"],
  github: ["disk", "programs", "home", "notes"],
  skills: ["disk", "programs", "notes", "github"],
  ai: ["disk"],
  bridge: ["disk", "programs", "home", "notes", "itself", "github", "skills", "ai"],
};

describe("the engine's folders", () => {
  const main = path.join(root, "src", "main");
  const folders = readdirSync(main, { withFileTypes: true }).filter((e) => e.isDirectory());

  it("are those on the map", () => {
    expect(folders.map((f) => f.name).sort()).toEqual(Object.keys(LEANS).sort());
  });

  it.each(Object.keys(LEANS))("%s leans only on what it may", (folder) => {
    const taken = readdirSync(path.join(main, folder)).flatMap((file) =>
      [...read(`src/main/${folder}/${file}`).matchAll(/from "\.\.\/(\w+)[/"]/g)].map((m) => m[1]),
    );
    const known = taken.filter((f) => f && f in LEANS);
    expect(known.filter((f) => !LEANS[folder]?.includes(f as string))).toEqual([]);
  });
});
