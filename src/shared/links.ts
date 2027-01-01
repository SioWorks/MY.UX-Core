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

/** Its path: in angle brackets, whatever it holds; or with its brackets in pairs, as `Notes_(old).md`; else to the first that closes. No `[` within the words: each would be gone on from to the line's end, and a line of nothing else would take hours. */
const PATH_LINK =
  /(!?)\[([^[\]\n]*)\]\(([ \t]*<[^<>\n]+>[^)\n]*|(?:[^()\n]|\([^()\n]*\))+|[^)\n]+)\)/g;
const NAME_LINK = /\[\[([^[\]\n|#]+)(?:#[^[\]\n|]*)?(?:\|([^[\]\n]*))?\]\]/g;
/** The words shown under the pointer, behind a link's path: `(a.md "why")`. */
const TITLE = /(?<!\s)\s+"[^"]*"$/;
/** What ends the sentence an import stands in, and is none of its path. */
const ENDS = ".,;:!?)]\"'";
const OUTSIDE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
/** An import: `@` after a line's start, a space or a bracket — never inside a word, as in an address — then a path, its spaces written `\ `. A quote or an apostrophe is part of a name, as Claude Code reads it. */
const IMPORT = /(^|[\s([])@((?:\\ |[^\s`\\])+)/g;
/** Where an import leads out of the home: the person's home, the disk's top, a drive. */
const ABSOLUTE = /^(?:~|\/|[a-z]:)/i;

/** The stretches of a text that are code — fenced blocks and inline code — where no link counts. */
export function codeIn(text: string): [number, number][] {
  const spans: [number, number][] = [];
  const fence = /^ {0,3}(`{3,}(?!`)(?!.*`)|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))/gm;
  for (const m of text.matchAll(fence)) spans.push([m.index, m.index + m[0].length]);
  const inline = /`[^`\n]+`/g;
  for (const m of text.matchAll(inline)) spans.push([m.index, m.index + m[0].length]);
  return spans;
}

/** Tells whether a place lies in one of these stretches: they are put in order once, then halved until it is found. */
function inside(spans: readonly [number, number][]): (at: number) => boolean {
  const whole: [number, number][] = [];
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = whole.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else whole.push([from, to]);
  }
  return (at) => {
    let [low, high] = [0, whole.length];
    while (low < high) {
      const mid = (low + high) >> 1;
      if ((whole[mid]?.[1] ?? 0) <= at) low = mid + 1;
      else high = mid;
    }
    return (whole[low]?.[0] ?? Number.POSITIVE_INFINITY) <= at;
  };
}

/** Tells the line a place stands in, from 1. Asked from the front to the back it goes on from the one before, so a long text is gone through once, not once for each link. */
function lines(text: string): (index: number) => number {
  let line = 1;
  let end = text.indexOf("\n");
  let last = 0;
  return (index) => {
    if (index < last) [line, end] = [1, text.indexOf("\n")];
    last = index;
    for (; end !== -1 && end < index; end = text.indexOf("\n", end + 1)) line++;
    return line;
  };
}

/** Every path link of a text, line by line, each line only as far as its last `)`: behind that, none can end. */
function* pathLinks(text: string): Generator<RegExpExecArray> {
  for (let at = text.indexOf("]("); at !== -1; ) {
    const from = text.lastIndexOf("\n", at) + 1;
    const end = text.indexOf("\n", at);
    const line = text.slice(from, end === -1 ? undefined : end);
    for (const m of line.slice(0, line.lastIndexOf(")") + 1).matchAll(PATH_LINK)) {
      m.index += from;
      yield m;
    }
    at = end === -1 ? -1 : text.indexOf("](", end);
  }
}

/** Every link to another note in a text, in order; `imports` for a file of the foundation, where `@` paths count. */
export function linksIn(text: string, imports = false): Link[] {
  const inCode = inside(codeIn(text));
  const lineAt = lines(text);
  const found: Link[] = [];
  for (const m of pathLinks(text)) {
    const [whole, bang, label, raw] = m;
    if (bang || inCode(m.index)) continue;
    const target = (raw ?? "")
      .trim()
      .replace(TITLE, "")
      .replace(/^<(.*)>$/, "$1");
    if (!target || OUTSIDE.test(target)) continue;
    found.push({
      kind: "path",
      target,
      text: label ?? "",
      line: lineAt(m.index),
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
      line: lineAt(m.index),
      from: m.index,
      to: m.index + m[0].length,
    });
  }
  // the pattern tries every letter; most notes hold no `@` at all
  if (imports && text.includes("@")) {
    for (const m of text.matchAll(IMPORT)) {
      const at = m.index + (m[1] ?? "").length;
      if (inCode(at)) continue;
      let raw = m[2] ?? "";
      let end = raw.length;
      while (ENDS.includes(raw[end - 1] ?? " ")) end--;
      raw = raw.slice(0, end);
      if (!raw) continue;
      const target = raw.replace(/\\ /g, " ");
      found.push({
        kind: "import",
        target,
        text: target,
        line: lineAt(at),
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

/** A letter such as ä is written whole, or as its letter and its dots: macOS's own programs name files the second way, everybody else types the first. Held against each other, both are one. */
const whole = (path: string) => path.normalize("NFC");

/** The notes there are, looked up: by path, each as it is written on disk; and those of one name, in capitals or small. */
type Known = { at: Map<string, string>; named: Map<string, string[]> };
const known = new WeakMap<readonly string[], Known>();

/** Worked out once for each list of notes, and kept as long as the list: a list is never changed, another one takes its place. */
function knownOf(notes: readonly string[]): Known {
  const had = known.get(notes);
  if (had) return had;
  // written alike goes before written otherwise: some disks hold both beside each other
  const at = new Map(notes.map((path) => [path, path]));
  const named = new Map<string, string[]>();
  for (const path of notes) {
    if (!at.has(whole(path))) at.set(whole(path), path);
    const name = whole(stem(path)).toLowerCase();
    const same = named.get(name);
    if (same) same.push(path);
    else named.set(name, [path]);
  }
  const now = { at, named };
  known.set(notes, now);
  return now;
}

/** The note a link points at, among the notes there are — or null: it leads nowhere. */
export function resolve(from: string, link: Link, notes: readonly string[]): string | null {
  const { at, named } = knownOf(notes);
  const noteAt = (path: string) => at.get(path) ?? at.get(whole(path)) ?? null;
  if (link.kind === "import") {
    const path = importPath(from, link.target);
    return path && noteAt(path);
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
    return noteAt(path) ?? (path.toLowerCase().endsWith(".md") ? null : noteAt(`${path}.md`));
  }
  const name = whole(link.target).toLowerCase();
  const brain = from.split("/").slice(0, 2).join("/");
  const matches = name.includes("/")
    ? notes.filter((n) => whole(n).toLowerCase().replace(/\.md$/, "").endsWith(name))
    : (named.get(name) ?? []);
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

/** The notes before and after some moved or were renamed, and where each one stands now. */
type Moves = {
  before: readonly string[];
  after: readonly string[];
  moved: (path: string) => string;
};

/** Where a link led, and where that stands now; null where it still leads there, or never led anywhere. */
function ledTo(link: Link, from: string, to: string, { before, after, moved }: Moves) {
  const target = resolve(from, link, before);
  if (!target) return null;
  const now = moved(target);
  return resolve(to, link, after) === now ? null : { target, now };
}

/** Whether `mendLinks` would write any of these links anew, told from the links alone; `imports` as there. */
export const needMending = (
  links: readonly Link[],
  from: string,
  to: string,
  moves: Moves,
  imports = false,
): boolean =>
  links.some(
    (link) => (imports || link.kind !== "import") && ledTo(link, from, to, moves) !== null,
  );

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
    const led = ledTo(link, from, to, { before, after, moved });
    if (!led) continue;
    const { target, now } = led;
    let written: string;
    if (link.kind === "import") {
      written = `@${relativeImport(to, now)}`;
    } else if (link.kind === "path") {
      const anchor = link.target.includes("#")
        ? `#${link.target.split("#").slice(1).join("#")}`
        : "";
      const title = TITLE.exec(text.slice(link.from, link.to - 1).trimEnd())?.[0] ?? "";
      const shown =
        link.text === nameOf(target) || link.text === wordsFor(target) ? wordsFor(now) : link.text;
      written = `[${shown}](${relativeLink(to, now)}${anchor}${title})`;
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
