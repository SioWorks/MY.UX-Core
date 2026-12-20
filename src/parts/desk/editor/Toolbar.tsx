import type { EditorView } from "@codemirror/view";
import { shortcutLabel } from "@myux/kit";
import { HEADINGS, LISTS, prefix, QUOTE, rule, wrap } from "./format";

// THE TOOLBAR over a note: headings one to four; bold, cursive,
// struck through, code; a quote, a list, a numbered list, a rule across the
// page — each button showing what it does. Then the note's size. Its page —
// as the window is, paper, or night — stands beside Live or Source.

export type Page = "window" | "paper" | "night";

export const PAGES = [
  { value: "window", name: "Window" },
  { value: "paper", name: "Paper" },
  { value: "night", name: "Night" },
] as const;

export const SIZES = { least: 13, most: 22, first: 15 };

export function Toolbar({
  view,
  size,
  onSize,
}: {
  view: EditorView | null;
  size: number;
  onSize: (size: number) => void;
}) {
  const act = (does: (v: EditorView) => void) => () => {
    if (view) does(view);
  };
  const tool = (name: string, face: string, does: (v: EditorView) => void, style?: object) => (
    <button
      key={name}
      type="button"
      className="desk-tool"
      title={name}
      aria-label={name}
      disabled={!view}
      style={style}
      onClick={act(does)}
    >
      {face}
    </button>
  );
  return (
    <div className="desk-toolbar" role="toolbar" aria-label="Formatting">
      <span className="desk-tool-group">
        {[1, 2, 3, 4].map((n) =>
          tool(`Heading ${n}`, `H${n}`, (v) => prefix(v, `${"#".repeat(n)} `, HEADINGS)),
        )}
      </span>
      <span className="desk-tool-group">
        {tool(`Bold — ${shortcutLabel("mod+b")}`, "B", (v) => wrap(v, "**"), { fontWeight: 800 })}
        {tool(`Cursive — ${shortcutLabel("mod+i")}`, "I", (v) => wrap(v, "*"), {
          fontStyle: "italic",
        })}
        {tool("Struck through", "S", (v) => wrap(v, "~~"), { textDecoration: "line-through" })}
        {tool("Code", "</>", (v) => wrap(v, "`"), {
          fontFamily: "var(--mx-face-label)",
          fontSize: 12,
        })}
      </span>
      <span className="desk-tool-group">
        {tool("Quote", "❝", (v) => prefix(v, "> ", QUOTE))}
        {tool("List", "•", (v) => prefix(v, "- ", LISTS))}
        {tool("Numbered list", "1.", (v) => prefix(v, "1. ", LISTS), {
          fontFamily: "var(--mx-face-label)",
        })}
        {tool("A rule across the page", "—", rule)}
      </span>
      <span className="desk-tool-group">
        <button
          type="button"
          className="desk-tool"
          title="Smaller text"
          aria-label="Smaller text"
          disabled={size <= SIZES.least}
          onClick={() => onSize(size - 1)}
        >
          A−
        </button>
        <button
          type="button"
          className="desk-tool"
          title="Larger text"
          aria-label="Larger text"
          disabled={size >= SIZES.most}
          onClick={() => onSize(size + 1)}
        >
          A+
        </button>
      </span>
    </div>
  );
}
