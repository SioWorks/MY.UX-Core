import { createHash } from "node:crypto";
import type { Find, Held } from "../../shared/github";

// THE LOOK FOR KEYS before anything is committed or pushed: every line that is new, held against
// the shapes keys and passwords have. What stands in GitHub once is out for good, taken out again
// or not. It knows shapes, not secrets: one of a shape it does not know goes through, and now and
// then it stops at something harmless. So it stops, says where, and the person decides.

/** Shapes nobody writes by chance. The commit guard, `.githooks/pre-commit`, knows the same. */
export const KEYS: [RegExp, string][] = [
  [/sk-ant-[\w-]{20,}/, "a key for Claude"],
  // never inside a word: "task-management-and-planning" is none
  [/(?<![A-Za-z0-9])sk-(?:proj-)?[\w-]{20,}/, "a key for ChatGPT"],
  [/AIza[\w-]{35}/, "a key for Google"],
  [/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}/, "a GitHub token"],
  [/AKIA[0-9A-Z]{16}/, "a key for Amazon"],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, "a key for Slack"],
  [/sbp_[a-f0-9]{30,}|sb_secret_[\w-]{20,}/, "a key for Supabase"],
  [/[sr]k_live_[A-Za-z0-9]{20,}/, "a key for Stripe"],
  [/vercel_[A-Za-z0-9]{20,}/, "a key for Vercel"],
  [/npm_[A-Za-z0-9]{36}/, "a key for npm"],
  [/eyJ[\w-]{15,2000}\.eyJ[\w-]{15,4000}\.[\w-]{10,}/, "a signed token"],
  [/-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/, "a private key"],
];

/** An address with a password in it; and a password written beside its name. */
const IN_ADDRESS = /:\/\/[^\s:@/"'`]{1,200}:([^\s@/"'`]{3,200})@/;
const NAMED =
  /\b[\w.-]{0,60}(?:password|passwd|passphrase|secret|token|api_?key)["']?\s*[:=]\s*(["'`])([^\s"'`]{8,300})\1/i;
const IN_ENV =
  /^\s*(?:export\s+)?[A-Z0-9_]{0,60}(?:PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY)[A-Z0-9_]{0,20}\s*=\s*([^\s"'`#]{8,300})\s*$/;

/** Words that stand where a password would: an example, a place to fill, a name to look up. */
const STANDS_FOR =
  /example|sample|change.?me|placeholder|your[-_ ]|made.?up|dummy|x{4}|\*{3}|\.{3}|[<>{}$()[\]]|^(?:user|pass(?:word)?|secret|token)$/i;
/** A password made to be one has letters and numbers; a plain word beside "token:" is a word. */
const looksMade = (said: string) =>
  /\d/.test(said) && /[a-z]/i.test(said) && !STANDS_FOR.test(said);

/** What in a line looks like a key: which kind, and its beginning. */
export function keyIn(line: string): { what: string; shown: string } | null {
  for (const [shape, what] of KEYS) {
    const [found] = shape.exec(line) ?? [];
    if (found) return { what, shown: `${found.slice(0, 8)}…` };
  }
  const inAddress = IN_ADDRESS.exec(line)?.[1];
  if (inAddress && !STANDS_FOR.test(inAddress))
    return { what: "a password in an address", shown: "://…:…@" };
  const named = NAMED.exec(line)?.[2] ?? IN_ENV.exec(line)?.[1];
  return named && looksMade(named)
    ? { what: "a password or a key", shown: `${named.slice(0, 2)}…` }
    : null;
}

/** A file that is there to hold keys, by its name; one that shows how to fill it is none. */
export function isKeyFile(file: string): boolean {
  const name = file.split("/").at(-1) ?? "";
  return (
    (/^\.env(?:\.|$)/i.test(name) &&
      !/\.(?:example|sample|template|dist|defaults?)$/i.test(name)) ||
    /^id_(?:rsa|dsa|ecdsa|ed25519)$/.test(name) ||
    /\.(?:p12|pfx|jks|keystore)$/i.test(name)
  );
}

/** A name as git writes it in a patch: unusual ones in quotes, their signs behind a stroke. */
function named(said: string): string {
  const plain = said.replace(/\t$/, "");
  if (!plain.startsWith('"')) return plain;
  const signs: Record<string, string> = { n: "\n", t: "\t", r: "\r" };
  return plain
    .slice(1, -1)
    .replace(/\\([0-7]{3}|.)/g, (_, c: string) =>
      /^\d{3}$/.test(c) ? String.fromCharCode(Number.parseInt(c, 8)) : (signs[c] ?? c),
    );
}

/** Most that are told one by one. */
const MOST = 20;

/**
 * Reads git's patches as they come, and looks at every line they add. A line of a file may look
 * like a patch's own, so how many lines belong to the file is counted, never guessed.
 */
export function lookForKeys() {
  const finds: Find[] = [];
  const marks: string[] = [];
  let file = "";
  let isNew = false;
  let at = 0;
  let gone = 0;
  let added = 0;
  /** In a commit that joins sides: how many sides, and how many lines of the place are still to come. */
  let sides = 0;
  let joined = 0;
  let rest: string[] = [];

  const found = (find: Find, of: string) => {
    finds.push(find);
    marks.push(createHash("sha256").update(`${find.path}\0${find.what}\0${of}`).digest("hex"));
  };

  const met = (name: string) => {
    file = name.replace(/^b\//, "");
    if (isNew && isKeyFile(file))
      found({ path: file, line: null, what: "a file meant for keys", shown: "" }, "");
  };

  function read(line: string): void {
    if (joined > 0) {
      const signs = line.slice(0, sides);
      if (signs.includes("-")) return;
      joined--;
      // what one of the sides had was looked at in its own commit
      const key = /^\++$/.test(signs) ? keyIn(line.slice(sides)) : null;
      if (key) found({ path: file, line: at, ...key }, line);
      at++;
      return;
    }
    if (gone > 0 && line.startsWith("-")) {
      gone--;
      return;
    }
    if (added > 0 && line.startsWith("+")) {
      added--;
      const key = keyIn(line.slice(1));
      if (key) found({ path: file, line: at, ...key }, line);
      at++;
      return;
    }
    const lines = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    const both = /^(@{3,})(?: -\d+(?:,\d+)?)+ \+(\d+)(?:,(\d+))? \1/.exec(line);
    if (both) {
      sides = (both[1]?.length ?? 1) - 1;
      at = Number(both[2]);
      joined = Number(both[3] ?? 1);
    } else if (lines) {
      gone = Number(lines[1] ?? 1);
      at = Number(lines[2]);
      added = Number(lines[3] ?? 1);
    } else if (/^diff --(?:git|combined|cc) /.test(line)) {
      file = "";
      isNew = false;
    } else if (line.startsWith("new file mode")) isNew = true;
    else if (line.startsWith("+++ ")) {
      const to = named(line.slice(4));
      if (to !== "/dev/null") met(to);
    } else {
      // one git takes for no text has no lines: its name alone says what it is
      const [, other] = /^Binary files \/dev\/null and (.+) differ$/.exec(line) ?? [];
      if (other) met(named(other));
    }
  }

  return {
    take(words: string): void {
      const [first = "", ...lines] = words.split("\n");
      rest.push(first);
      if (!lines.length) return;
      // a line in many pieces is put together once, at its end
      read(rest.join(""));
      rest = [lines.pop() ?? ""];
      for (const line of lines) read(line);
    },
    /** What was found, and the mark of exactly that: who hands it back has seen it. Null, when nothing was. */
    end(): Held | null {
      const last = rest.join("");
      if (last) read(last);
      if (!finds.length) return null;
      const mark = createHash("sha256").update(marks.sort().join("\n")).digest("hex");
      return { mark, count: finds.length, finds: finds.slice(0, MOST) };
    },
  };
}

/** How git is asked for what is new, a file after the other: in full, whatever the person's settings say of patches. */
export const PATCH = [
  ...["-c", "core.quotePath=false", "diff-tree", "-r", "-p", "--root", "--no-color"],
  ...["--no-ext-diff", "--no-textconv", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/"],
];
