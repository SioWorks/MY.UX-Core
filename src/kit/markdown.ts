import { GFM, parser } from "@lezer/markdown";
import { createElement, type ReactNode } from "react";

// MARKDOWN, AS IT READS, drawn as the page's own elements — paragraphs, headings, lists, quotes,
// code, tables, bold, italic, links' words: a turn of a log, a project's README. Read with the
// parser the Desk's editor reads with (@lezer/markdown), with GitHub's tables, so a text reads the
// same everywhere. Nothing is taken as HTML: what a text holds is only ever shown as text, never
// run. It stands in a place of the class `mx-md`, which gives it its look. A text may come from
// anybody, made to keep the window busy or to break it: two limits hold it.

/** The longest paragraph that is looked through for bold, links and code; a longer one stands as it is written. The parser may take a second for 20,000 letters without an end. */
const LONGEST = 10_000;
/** How deep one thing may lie in another; what lies deeper stands as it is written. */
const DEEPEST = 100;
/** A line that opens more quotes and lists in one another than that. */
const TOO_DEEP = new RegExp(
  `^(?:[ \\t]*(?:>|(?:[-*+]|\\d{1,9}[.)])[ \\t])){${DEEPEST + 1},}.*$`,
  "gm",
);

const reader = parser.configure([
  GFM,
  {
    parseInline: [
      {
        name: "Long",
        before: "Escape",
        parse: (cx) => (cx.end - cx.offset > LONGEST ? cx.end : -1),
      },
    ],
  },
]);
/** The text, read. A line that goes too deep is held for plain letters, as many as it has: every other stands where it stood. */
const read = (text: string) =>
  reader.parse(text.replace(TOO_DEEP, (line) => "x".repeat(line.length)));
type Node = ReturnType<typeof read>["topNode"];

/** Marks the reader sees and the page leaves out: the `**`, the `#`, the `-`, a link's address. */
const MARKS = new Set([
  "EmphasisMark",
  "HeaderMark",
  "ListMark",
  "QuoteMark",
  "CodeMark",
  "CodeInfo",
  "LinkMark",
  "URL",
  "LinkTitle",
  "LinkLabel",
  "TableDelimiter",
  "StrikethroughMark",
]);

/** Blocks: their children are blocks, and the space between them is not text. */
const BLOCKS: Record<string, string> = {
  Document: "div",
  BulletList: "ul",
  OrderedList: "ol",
  ListItem: "li",
  Blockquote: "blockquote",
};

/** Inline wrappers: their children are text and marks. */
const INLINE: Record<string, string> = {
  Paragraph: "p",
  ATXHeading1: "h1",
  ATXHeading2: "h2",
  ATXHeading3: "h3",
  ATXHeading4: "h4",
  ATXHeading5: "h5",
  ATXHeading6: "h6",
  SetextHeading1: "h1",
  SetextHeading2: "h2",
  Emphasis: "em",
  StrongEmphasis: "strong",
  InlineCode: "code",
  Strikethrough: "s",
  Link: "a",
  Image: "span",
  Task: "p",
  TableCell: "span",
};

/** What a text holds beside its words: HTML and pictures. */
const DRESS = new Set(["HTMLBlock", "CommentBlock", "HTMLTag", "Comment", "Image"]);

function children(node: Node): Node[] {
  const all: Node[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) all.push(child);
  return all;
}

/** The node's words: its source between its children, its children drawn, its marks left out. */
function inline(node: Node, src: string, deep: number): ReactNode[] {
  const out: ReactNode[] = [];
  let at = node.from;
  for (const child of children(node)) {
    if (child.from > at) out.push(src.slice(at, child.from));
    if (!MARKS.has(child.name)) out.push(draw(child, src, out.length, deep + 1));
    at = child.to;
  }
  if (node.to > at) out.push(src.slice(at, node.to));
  return out;
}

function draw(node: Node, src: string, key: number, deep = 0): ReactNode {
  if (deep > DEEPEST) return src.slice(node.from, node.to);
  const name = node.name;
  const block = BLOCKS[name];
  if (block) {
    const props: Record<string, unknown> = { key };
    if (name === "OrderedList") {
      const first = node.getChild("ListItem")?.getChild("ListMark");
      const start = first ? Number.parseInt(src.slice(first.from, first.to), 10) : 1;
      if (start !== 1) props.start = start;
    }
    return createElement(
      block,
      props,
      children(node)
        .filter((c) => !MARKS.has(c.name))
        .map((c, i) => draw(c, src, i, deep + 1)),
    );
  }
  switch (name) {
    case "FencedCode":
    case "CodeBlock": {
      const text = node
        .getChildren("CodeText")
        .map((c) => src.slice(c.from, c.to))
        .join("\n");
      return createElement(
        "pre",
        { key },
        createElement(
          "code",
          null,
          name === "CodeBlock" ? dedent(src.slice(node.from, node.to)) : text,
        ),
      );
    }
    case "HorizontalRule":
      return createElement("hr", { key });
    case "HTMLBlock":
    case "CommentBlock":
      return createElement("p", { key }, src.slice(node.from, node.to));
    case "Table":
      return createElement(
        "table",
        { key },
        createElement(
          "tbody",
          null,
          children(node)
            .filter((c) => c.name === "TableHeader" || c.name === "TableRow")
            .map((row, i) =>
              createElement(
                "tr",
                { key: i },
                row
                  .getChildren("TableCell")
                  .map((cell, j) =>
                    createElement(
                      row.name === "TableHeader" ? "th" : "td",
                      { key: j },
                      inline(cell, src, deep),
                    ),
                  ),
              ),
            ),
        ),
      );
    case "HardBreak":
      return createElement("br", { key });
    case "Escape":
      return src.slice(node.from + 1, node.to);
    case "Entity":
    case "Autolink":
    case "HTMLTag":
    case "Comment":
      return src.slice(node.from, node.to);
  }
  const tag = INLINE[name];
  if (tag) {
    const props: Record<string, unknown> = { key };
    if (name === "Link") {
      const url = node.getChild("URL");
      if (url) props.title = src.slice(url.from, url.to);
    }
    return createElement(tag, props, inline(node, src, deep));
  }
  return src.slice(node.from, node.to);
}

/** An indented code block, its four spaces taken off. */
const dedent = (text: string): string => text.replace(/^( {4}|\t)/gm, "");

/** A markdown text, drawn. HTML in it is shown as it is written. */
export function markdown(text: string): ReactNode {
  return draw(read(text).topNode, text, 0);
}

/** A markdown text without its HTML and its pictures: a README made for GitHub's own page, its words alone. */
export function markdownWords(text: string): string {
  const cut: [number, number][] = [];
  read(text).iterate({
    enter: (node) => {
      if (!DRESS.has(node.name)) return true;
      cut.push([node.from, node.to]);
      return false;
    },
  });
  let out = "";
  let at = 0;
  for (const [from, to] of cut) {
    out += text.slice(at, from);
    // what stands between a block's tags is words
    out += text
      .slice(from, to)
      .replace(/^!\[[\s\S]*$/, "")
      .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<[^>]*>/g, "");
    at = to;
  }
  // a link that held only a picture holds nothing now
  return (out + text.slice(at)).replace(/\[\s*\]\([^)\n]*\)/g, "").replace(/^[ \t]+$/gm, "");
}
