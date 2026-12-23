// LINKS BETWEEN NOTES — one reader for the engine and the window alike.
//
// A note links two ways, and both are read:
//   [colours](Ideas/colours.md)  a path, relative to the note — what MY.UX writes:
//                                GitHub shows it as a link, and any AI can open it
//   [[colours]]                  a name, the short way
// and, in the foundation only — CLAUDE.md, AGENTS.md and what they bring in —
//   @brains/Rules/how\ we\ work.md  an import, as Claude Code reads it: the file
//                                is read with the one that names it, always
// Links to the web, to an anchor alone, or inside code are not links between notes.
//
// Paths here are home-relative and written with "/": "brains/Work/plan.md".

export type Link = {
  kind: "path" | "name" | "import";
  /** What the link points at, as written: a path, or a name. */
  target: string;
  /** What the reader sees. */
  text: string;
  /** Its line, from 1. */
  line: number;
  /** Where it stands in the text: from, to. */
  from: number;
  to: number;
};

/** Its path: in angle brackets, whatever it holds; or with its brackets in pairs, as `Notes_(old).md`; else to the first that closes. */
const PATH_LINK =
  /(!?)\[([^\]\n]*)\]\(([ \t]*<[^<>\n]+>[^)\n]*|(?:[^()\n]|\([^()\n]*\))+|[^)\n]+)\)/g;
const NAME_LINK = /\[\[([^\]\n|#]+)(?:#[^\]\n|]*)?(?:\|([^\]\n]*))?\]\]/g;
const OUTSIDE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
/** An import: `@` after a line's start, a space or a bracket — never inside a word, as in an address — then a path, its spaces written `\ `. A quote or an apostrophe is part of a name, as Claude Code reads it. */
const IMPORT = /(^|[\s([])@((?:\\ |[^\s`\\])+)/g;
/** Where an import leads out of the home: the person's home, the disk's top, a drive. */
const ABSOLUTE = /^(?:~|\/|[a-z]:)/i;

/** The stretches of a text that are code — fenced blocks and inline code — where no link counts. */
export function codeIn(text: string): [number, number][] {
  const spans: [number, number][] = [];
  const fence = /^ {0,3}(`{3,}(?!.*`)|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))/gm;
  for (const m of text.matchAll(fence)) spans.push([m.index, m.index + m[0].length]);
  const inline = /`[^`\n]+`/g;
  for (const m of text.matchAll(inline)) spans.push([m.index, m.index + m[0].length]);
  return spans;
}

function lineAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

/** Every link to another note in a text, in order; `imports` for a file of the foundation, where `@` paths count. */
export function linksIn(text: string, imports = false): Link[] {
  const code = codeIn(text);
  const inCode = (i: number) => code.some(([a, b]) => i >= a && i < b);
  const found: Link[] = [];
  for (const m of text.matchAll(PATH_LINK)) {
    const [whole, bang, label, raw] = m;
    if (bang || inCode(m.index)) continue;
    const target = (raw ?? "")
      .trim()
      .replace(/\s+"[^"]*"$/, "")
      .replace(/^<(.*)>$/, "$1");
    if (!target || OUTSIDE.test(target)) continue;
    found.push({
      kind: "path",
      target,
      text: label ?? "",
      line: lineAt(text, m.index),
      from: m.index,
      to: m.index + whole.length,
    });
  }
  for (const m of text.matchAll(NAME_LINK)) {
    if (inCode(m.index)) continue;
    const name = (m[1] ?? "").trim();
    if (!name) continue;
    found.push({
      kind: "name",
      target: name,
      text: (m[2] ?? name).trim(),
      line: lineAt(text, m.index),
      from: m.index,
      to: m.index + m[0].length,
    });
  }
  if (imports) {
    for (const m of text.matchAll(IMPORT)) {
      const at = m.index + (m[1] ?? "").length;
      if (inCode(at)) continue;
      const raw = (m[2] ?? "").replace(/[.,;:!?)\]"']+$/, "");
      if (!raw) continue;
      const target = raw.replace(/\\ /g, " ");
      found.push({
        kind: "import",
        target,
        text: target,
        line: lineAt(text, at),
        from: at,
        to: at + 1 + raw.length,
      });
    }
  }
  return found.sort((a, b) => a.from - b.from);
}

/** A "/" path with "." and ".." worked out; null if it climbs out of the top. */
export function normalise(path: string): string | null {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (!out.length) return null;
      out.pop();
    } else out.push(part);
  }
  return out.join("/");
}

const folderOf = (path: string) => path.split("/").slice(0, -1).join("/");
const stem = (path: string) => (path.split("/").pop() ?? "").replace(/\.md$/i, "");

/** Where an import from `from` leads, home-relative — or null when it leads out of the home. */
export function importPath(from: string, target: string): string | null {
  if (ABSOLUTE.test(target)) return null;
  return normalise(`${folderOf(from)}/${target}`) || null;
}

/** The note a link points at, among the notes there are — or null: it leads nowhere. */
export function resolve(from: string, link: Link, notes: readonly string[]): string | null {
  if (link.kind === "import") {
    const path = importPath(from, link.target);
    return path !== null && notes.includes(path) ? path : null;
  }
  if (link.kind === "path") {
    let target = link.target.split("#")[0] ?? "";
    try {
      target = decodeURIComponent(target);
    } catch {
      // a path that is not percent-encoded is taken as it is
    }
    const path = normalise(`${folderOf(from)}/${target}`);
    if (!path) return null;
    const candidates = path.toLowerCase().endsWith(".md") ? [path] : [path, `${path}.md`];
    return notes.find((n) => candidates.includes(n)) ?? null;
  }
  const name = link.target.toLowerCase();
  const brain = from.split("/").slice(0, 2).join("/");
  const matches = notes.filter((n) => {
    if (name.includes("/")) return n.toLowerCase().replace(/\.md$/, "").endsWith(name);
    return stem(n).toLowerCase() === name;
  });
  return (
    matches.find((n) => folderOf(n) === folderOf(from)) ??
    matches.find((n) => n.startsWith(`${brain}/`)) ??
    matches[0] ??
    null
  );
}

/** The names of the way from one note's folder to another note. */
function wayTo(from: string, to: string): string[] {
  const a = folderOf(from).split("/").filter(Boolean);
  const b = to.split("/");
  let same = 0;
  while (same < a.length && same < b.length - 1 && a[same] === b[same]) same++;
  return [...a.slice(same).map(() => ".."), ...b.slice(same)];
}

/** The path to write in a link from one note to another: relative, each name encoded — its brackets too, which would end the link. */
export function relativeLink(from: string, to: string): string {
  return wayTo(from, to)
    .map((name) => encodeURIComponent(name).replace(/\(/g, "%28").replace(/\)/g, "%29"))
    .join("/");
}

/** A note's name as a link's words: without the square brackets, which would end them. */
const wordsFor = (path: string) => stem(path).replace(/[[\]]/g, "") || "note";

/** The link to write from one note to another: its name, and the path to it. */
export function linkTo(from: string, to: string): string {
  return `[${wordsFor(to)}](${relativeLink(from, to)})`;
}

/** The path to write in an import: relative, its spaces written `\ `, as Claude Code reads them. */
export function relativeImport(from: string, to: string): string {
  return wayTo(from, to).join("/").replace(/ /g, "\\ ");
}

/** A note's name, as a link shows it: its file name without .md. */
export function nameOf(path: string): string {
  return stem(path);
}

/** Whether a name link `[[…]]` written from `from` would lead to `target` among `notes`. */
function nameLeads(name: string, from: string, target: string, notes: readonly string[]): boolean {
  const probe: Link = { kind: "name", target: name, text: name, line: 1, from: 0, to: 0 };
  return resolve(from, probe, notes) === target;
}

/** The shortest name that leads from `from` to `target`: its name, or more of its folders. */
function nameFor(from: string, target: string, notes: readonly string[]): string {
  const parts = target.replace(/\.md$/i, "").split("/");
  for (let n = 1; n <= parts.length - 1; n++) {
    const name = parts.slice(-n).join("/");
    if (nameLeads(name, from, target, notes)) return name;
  }
  return parts.slice(1).join("/");
}

/**
 * A note's text with its links mended after notes moved or were renamed.
 * `from` is where the note stood, `to` where it stands now; `before` and
 * `after` are every note, then and now; `moved` gives a note's new path.
 * A link is written anew only where it no longer leads where it led; a link
 * that led nowhere is left as it is. A path link's shown text follows the
 * name when it was the name. With `imports` — a file of the foundation — its
 * `@` imports are mended too.
 */
export function mendLinks(
  text: string,
  from: string,
  to: string,
  before: readonly string[],
  after: readonly string[],
  moved: (path: string) => string,
  imports = false,
): { text: string; mended: number } {
  let out = "";
  let last = 0;
  let mended = 0;
  for (const link of linksIn(text, imports)) {
    if (link.from < last) continue;
    const target = resolve(from, link, before);
    if (!target) continue;
    const now = moved(target);
    if (resolve(to, link, after) === now) continue;
    let written: string;
    if (link.kind === "import") {
      written = `@${relativeImport(to, now)}`;
    } else if (link.kind === "path") {
      const anchor = link.target.includes("#")
        ? `#${link.target.split("#").slice(1).join("#")}`
        : "";
      const shown =
        link.text === nameOf(target) || link.text === wordsFor(target) ? wordsFor(now) : link.text;
      written = `[${shown}](${relativeLink(to, now)}${anchor})`;
    } else {
      const raw = text.slice(link.from, link.to);
      const rest = /^\[\[[^\]|#]+((?:#[^\]|]*)?(?:\|[^\]]*)?)\]\]$/.exec(raw)?.[1] ?? "";
      const name = nameFor(to, now, after);
      if (/[[\]|#]/.test(name)) {
        // a name such a link cannot hold: the path instead, its place and its words kept
        const [, anchor = "", words] = /^(#[^|]*)?(?:\|(.*))?$/.exec(rest) ?? [];
        written = `[${words || wordsFor(now)}](${relativeLink(to, now)}${anchor})`;
      } else written = `[[${name}${rest}]]`;
    }
    out += text.slice(last, link.from) + written;
    last = link.to;
    mended++;
  }
  return { text: out + text.slice(last), mended };
}
