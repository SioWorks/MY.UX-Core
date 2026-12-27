import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keepOwn, OWN } from "../../src/main/notes/own";
import { tallyOf } from "../../src/shared/written";

// MY.UX'S OWN FILES: read as they stand; met for the first time nothing is marked; after an
// update what changed is, against what was last seen, until it is seen; never written to.

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-own-"));
  for (const name of OWN) writeFileSync(path.join(root, name), `# ${name}\n\none\ntwo\n`);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const kept = () => path.join(root, "kept", "own-seen.json");
const at = (version: string) => keepOwn(root, kept(), version);
const rules = (text: string) => writeFileSync(path.join(root, "AGENTS.md"), text);

describe("MY.UX's own files", () => {
  it("are read in order, and nothing is marked the first time", async () => {
    const { version, files } = await at("1.0.0").read();
    expect(version).toBe("1.0.0");
    expect(files.map((f) => f.name)).toEqual(["README.md", "AGENTS.md", "CLAUDE.md"]);
    expect(files.every((f) => f.places.length === 0 && f.since === null)).toBe(true);
    expect(files[1]?.text).toBe("# AGENTS.md\n\none\ntwo\n");
  });

  it("show what an update changed, until it is seen", async () => {
    await at("1.0.0").read();
    rules("# AGENTS.md\n\none, in other words\ntwo\nthree\n");
    const later = at("1.1.0");
    for (const _ of [1, 2]) {
      const file = (await later.read()).files[1];
      expect(file?.since).toBe("1.0.0");
      expect(tallyOf({ made: null, places: file?.places ?? [] })).toEqual({
        added: 1,
        out: 0,
        changed: 1,
      });
    }
    await later.seen(["AGENTS.md"]);
    const after = (await later.read()).files[1];
    expect(after).toMatchObject({ places: [], since: null });
    // changed once more: against what was seen last
    rules("# AGENTS.md\n\none, in other words\ntwo\n");
    expect((await later.read()).files[1]?.since).toBe("1.1.0");
  });

  it("only these three: a name from elsewhere is nothing, and a file not there is left out", async () => {
    rmSync(path.join(root, "CLAUDE.md"));
    const own = at("1.0.0");
    await own.seen(["../secret", "AGENTS.md", "package.json"]);
    expect((await own.read()).files.map((f) => f.name)).toEqual(["README.md", "AGENTS.md"]);
    expect(Object.keys(JSON.parse(readFileSync(kept(), "utf8"))).sort()).toEqual([
      "AGENTS.md",
      "README.md",
    ]);
  });

  it("a broken record counts as nothing seen; no file of theirs is touched", async () => {
    await at("1.0.0").read();
    writeFileSync(kept(), "{ broken");
    const { files } = await at("1.0.0").read();
    expect(files.every((f) => f.places.length === 0)).toBe(true);
    expect(readdirSync(root).sort()).toEqual(["AGENTS.md", "CLAUDE.md", "README.md", "kept"]);
    expect(readdirSync(path.join(root, "kept"))).toEqual(["own-seen.json"]);
  });
});
