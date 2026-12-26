import { codeIn, importPath, linksIn } from "./links";

// ONE LINE IN A FILE of the foundation: put in, and taken out, the rest left as it stands — but
// for what the line leaves empty: a blank line double, a heading with nothing under it any more.

/** The text with the line in it: a paragraph of its own before the first section, else at the end. Never inside a code block: a line there is not read. */
export function withLine(text: string, line: string): string {
  const code = codeIn(text);
  const isCode = (at: number) => code.some(([from, to]) => at >= from && at < to);
  let at = 0;
  for (const there of text.split("\n")) {
    if (there.replace(/\r$/, "") === line && !isCode(at)) return text;
    at += there.length + 1;
  }
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const section = [...text.matchAll(/^## /gm)].map((m) => m.index).find((at) => !isCode(at));
  if (section !== undefined)
    return `${text.slice(0, section)}${line}${eol}${eol}${text.slice(section)}`;
  const before = text.trimEnd();
  // a code block never closed runs to the end of the file: the line goes before it
  const open = codeIn(`${before}${eol}${eol}${line}`).find(([, to]) => to > before.length)?.[0];
  if (open !== undefined) return `${text.slice(0, open)}${line}${eol}${eol}${text.slice(open)}`;
  return before ? `${before}${eol}${eol}${line}${eol}` : `${line}${eol}`;
}

/**
 * The text with a line of a list in it, right under the list's line that names `beside` in the same
 * way — "- `parts/`" — and under what that line goes on with; where there is none, as `withLine`
 * puts it. `item` is written as a list's line, "- " and its words; it takes the sign its neighbour has.
 */
export function withItem(text: string, item: string, beside: string): string {
  const code = codeIn(text);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split("\n");
  let at = 0;
  for (let i = 0; i < lines.length; i++) {
    const start = at;
    at += (lines[i] ?? "").length + 1;
    const sign = /^(\s*[-*+] )/.exec(lines[i] ?? "")?.[1];
    if (!sign || !lines[i]?.startsWith(`${sign}${beside}`)) continue;
    if (code.some(([from, to]) => start >= from && start < to)) continue;
    // what the neighbour goes on with: lines further in than its sign
    const further = new RegExp(`^\\s{${sign.length}}\\s*\\S`);
    let end = i + 1;
    while (further.test(lines[end] ?? "")) end++;
    const last = end === lines.length;
    lines.splice(end, 0, `${sign}${item.slice(2)}${last || eol === "\n" ? "" : "\r"}`);
    // the neighbour was the file's last line, with no ending of its own
    if (last && eol !== "\n") lines[end - 1] = `${(lines[end - 1] ?? "").replace(/\r$/, "")}\r`;
    return lines.join("\n");
  }
  return withLine(text, item);
}

const levelOf = (line: string | undefined) => /^(#{1,6})\s/.exec(line ?? "")?.[1]?.length ?? 0;

/** The text without the line at this index, and without what it leaves empty; every other line keeps its own ending. */
function withoutAt(text: string, at: number): string {
  // the lines, each beside the ending after it
  const cut = text.split(/(\r?\n)/);
  const lines = cut.filter((_, i) => i % 2 === 0);
  const ends = cut.filter((_, i) => i % 2 === 1);
  const drop = (from: number, many: number) => {
    lines.splice(from, many);
    ends.splice(from, many);
  };
  const blank = (i: number) => !lines[i]?.trim();
  drop(at, blank(at + 1) && blank(at - 1) ? 2 : 1);
  // the heading over it, when all it had was this line; a file's title stays
  let over = at - 1;
  while (over >= 0 && blank(over)) over--;
  let under = at;
  while (under < lines.length && blank(under)) under++;
  const level = levelOf(lines[over]);
  const next = levelOf(lines[under]);
  if (level > 1 && (under === lines.length || (next > 0 && next <= level)))
    drop(over, under - over);
  return lines.map((l, i) => (i < lines.length - 1 ? l + (ends[i] ?? "\n") : l)).join("");
}

const JOINS = "[ \\t]*,[ \\t]*|[ \\t]+(?:and|und|&)[ \\t]+";
const JOINED_BEFORE = new RegExp(`(?:${JOINS})$`);
const JOINED_AFTER = new RegExp(`^(?:${JOINS})`);

/**
 * The text of a file of the foundation, no longer asking for the file at `path`. A line that
 * brings in nothing else goes whole, its words with it; one that leads elsewhere too keeps the
 * rest, and only the import is cut out of it.
 */
export function withoutImport(text: string, from: string, path: string): string {
  for (;;) {
    const links = linksIn(text, true);
    const link = links.find((l) => l.kind === "import" && importPath(from, l.target) === path);
    if (!link) return text;
    if (links.some((l) => l !== link && l.line === link.line)) {
      const before = text.slice(0, link.from);
      const after = text.slice(link.to);
      text = JOINED_BEFORE.test(before)
        ? before.replace(JOINED_BEFORE, "") + after
        : before + after.replace(JOINED_AFTER, "").replace(/^[ \t]+/, "");
    } else text = withoutAt(text, link.line - 1);
  }
}
