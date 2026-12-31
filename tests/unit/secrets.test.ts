import { expect, test } from "vitest";
import { isKeyFile, keyIn, lookForKeys } from "../../src/main/github/secrets";
import { worked } from "./worked";

// The look for keys before a commit and a push. No key here is one: each is put together from
// pieces, or the guard at this repository's own commits would refuse the file.

const some = (n: number) => "aB3".repeat(Math.ceil(n / 3)).slice(0, n);
const KEYS = [
  `sk-${"ant"}-api03-${some(40)}`,
  `sk-${"proj"}-${some(40)}`,
  `AI${"za"}${some(35)}`,
  `gh${"p"}_${some(36)}`,
  `github_${"pat"}_${some(40)}`,
  `AK${"IA"}${"A1B2".repeat(4)}`,
  `xox${"b"}-1234567890-${some(12)}`,
  `sk_${"live"}_${some(24)}`,
  `-----BEGIN ${"RSA"} PRIVATE KEY-----`,
  `eyJ${some(20)}.eyJ${some(20)}.${some(20)}`,
];

test("a line that holds a key is known, whatever stands around it; only its beginning is shown", () => {
  for (const key of KEYS) {
    const found = keyIn(`  "key": "${key}", // mine`);
    expect(found, key).not.toBeNull();
    expect(found?.shown.length).toBeLessThan(10);
    expect(key.startsWith(found?.shown.slice(0, -1) ?? "?")).toBe(true);
  }
  for (const line of [
    `const url = "postgres:${"//"}garden:${some(12)}@db.example.com/beds";`,
    `password: "${some(12)}"`,
    `"apiKey" = '${some(20)}'`,
    `DB_PASSWORD=${some(12)}`,
    `export SERVICE_TOKEN=${some(20)}`,
  ])
    expect(keyIn(line), line).not.toBeNull();
});

test("what only talks of keys is none", () => {
  for (const line of [
    "",
    "The key to a good garden is water, and a password is not needed.",
    "const password = process.env.DB_PASSWORD;",
    'password: "your-password-1"',
    'token: "example-token-123"',
    'const token = "identifier";',
    "DB_PASSWORD=",
    "API_KEY=<your key 1 here>",
    "https://github.com/garden/beans",
    "https://user:password@example.com",
    "git@github.com:garden/beans.git",
    "a1b2c3d4".repeat(5),
    `integrity sha512-${some(80)}==`,
  ])
    expect(keyIn(line), line).toBeNull();
});

test("a word that only ends like the beginning of a key is none", () => {
  for (const line of [
    "[Plans](docs/task-management-and-scheduling.md)",
    "https://example.com/ask-good-questions-on-the-forum",
    "mask-gradient-to-bottom-right-corner",
  ])
    expect(keyIn(line), line).toBeNull();
  expect(keyIn(`key=${["sk", "proj", "a1".repeat(12)].join("-")}`)?.what).toBe("a key for ChatGPT");
});

test("a file meant for keys that git takes for no text is known by its name", () => {
  const look = lookForKeys();
  look.take(
    [
      "diff --git a/my cert.p12 b/my cert.p12",
      "new file mode 100644",
      "index 0000000..1111111",
      "Binary files /dev/null and b/my cert.p12 differ",
      "diff --git a/film.mov b/film.mov",
      "new file mode 100644",
      "Binary files /dev/null and b/film.mov differ",
      "",
    ].join("\n"),
  );
  expect(look.end()?.finds).toEqual([
    { path: "my cert.p12", line: null, what: "a file meant for keys", shown: "" },
  ]);
});

test("a line of many megabytes is put together once", () => {
  const look = lookForKeys();
  look.take("diff --git a/a.js b/a.js\n+++ b/a.js\n@@ -0,0 +1 @@\n+");
  const piece = "x = 1; ".repeat(9000);
  const took = worked();
  for (let i = 0; i < 300; i++) look.take(piece);
  look.take("\n");
  expect(look.end()).toBeNull();
  // about 19 MB: put together anew for every piece it took seconds
  expect(took()).toBeLessThan(3000);
});

test("a file meant for keys, by its name", () => {
  for (const file of [".env", "site/.env.local", ".env.production", "keys/id_rsa", "a.p12"])
    expect(isKeyFile(file), file).toBe(true);
  for (const file of [".env.example", "env.md", ".environment", "id_rsa.pub", "Talk.key", "a.pem"])
    expect(isKeyFile(file), file).toBe(false);
});

test("in git's patches only what is new counts; where it stands is said, in pieces of any size", () => {
  const key = KEYS[0];
  const patch = [
    "1f".repeat(20),
    "diff --git a/one two.md b/one two.md",
    "index 1..2 100644",
    "--- a/one two.md\t",
    "+++ b/one two.md\t",
    "@@ -3 +3,2 @@ a heading",
    `-gone: ${key}`,
    "+a line",
    `+new: ${key}`,
    "@@ -10,0 +12 @@",
    // a line of the file that looks like a patch's own
    "+++ b/elsewhere.md",
    'diff --git "a/\\"q\\".md" "b/\\"q\\".md"',
    "new file mode 100644",
    "--- /dev/null",
    '+++ "b/\\"q\\".md"',
    "@@ -0,0 +1 @@",
    `+${key}`,
    "\\ No newline at end of file",
    "diff --git a/.env b/.env",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/.env",
    "@@ -0,0 +1 @@",
    "+PORT=3000",
    "diff --git a/old.md b/old.md",
    "deleted file mode 100644",
    "--- a/old.md",
    "+++ /dev/null",
    "@@ -1 +0,0 @@",
    `-${key}`,
    "",
  ].join("\n");
  const held = (size: number) => {
    const look = lookForKeys();
    for (let i = 0; i < patch.length; i += size) look.take(patch.slice(i, i + size));
    return look.end();
  };
  const all = held(patch.length);
  expect(all?.finds.map((f) => [f.path, f.line, f.what])).toEqual([
    ["one two.md", 4, "a key for Claude"],
    ['"q".md', 1, "a key for Claude"],
    [".env", null, "a file meant for keys"],
  ]);
  expect(all?.count).toBe(3);
  // the whole key is told to no one
  expect(JSON.stringify(all)).not.toContain(key);
  for (const size of [1, 7, 64]) expect(held(size)).toEqual(all);
  // another find is another mark
  const other = lookForKeys();
  other.take(patch.replaceAll(some(40), some(39)));
  expect(other.end()?.mark).not.toBe(all?.mark);
  expect(lookForKeys().end()).toBeNull();
});
