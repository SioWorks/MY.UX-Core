import type { Changed, ChangeKind, ToldChange } from "@myux/kit";
import { besideHeading, parseLog, type Turn } from "./read";

// WHAT CHANGED IN A LOG, told as a log is read: this answer is new, that prompt was changed — not
// line by line. What stands outside its turns, a title an AI gave, is told by the line. Pure.

export type Part = "prompt" | "answer";
const NAMES: Record<Part, [string, string]> = {
  prompt: ["prompt", "prompts"],
  answer: ["answer", "answers"],
};

/** Where every part of the log begins and ends, by the lines of its headings, counted from 1. */
function partsIn(turns: readonly Turn[], end: number) {
  const parts = turns
    .flatMap((turn) => [
      { turn, part: "prompt" as const, from: turn.promptLine },
      { turn, part: "answer" as const, from: turn.answerLine },
    ])
    .filter((p): p is typeof p & { from: number } => p.from !== null)
    .sort((a, b) => a.from - b.from);
  return parts.map((p, i) => ({ ...p, to: (parts[i + 1]?.from ?? end + 1) - 1 }));
}

/** Whether a line says something: a blank one does not, nor a turn's heading alone, which only holds a slot. */
const says = (line: string) => line.trim() !== "" && besideHeading(line) !== "";
const OTHER: [string, string] = ["other line", "other lines"];

export function toldInLog(text: string, changed: readonly Changed[]): ToldChange[] {
  const lines = text.split(/\r?\n/);
  const parts = partsIn(parseLog(text).turns, lines.length);
  /** Where the first turn begins: what stands over it is told by the line. */
  const first = parts[0]?.from ?? lines.length + 1;
  const told: ToldChange[] = [];
  /** The lines that say something new, and those where something else was said before, counted from 1. */
  const fresh = new Set<number>();
  const other = new Set<number>();
  const outside = (kind: ChangeKind, line: number, of: readonly string[]) => {
    const many = of.filter(says).length;
    if (many) told.push({ kind, line, many, of: OTHER });
  };
  for (const { kind, line, was, put } of changed) {
    if (kind === "deleted") {
      // a turn taken out whole stood under this one, and was none of its words
      const next = was.findIndex((l) => besideHeading(l) !== null);
      const own = next < 0 || line < first ? was : was.slice(0, next);
      if (line < first) outside(kind, line, own);
      else if (own.some(says)) other.add(line);
      if (own !== was) outside(kind, line, was.slice(next));
      continue;
    }
    outside(kind, line, put.slice(0, Math.max(0, first - line)));
    for (const [i, words] of put.entries())
      if (line + i >= first && says(words))
        (kind === "changed" && was.some(says) ? other : fresh).add(line + i);
  }
  // a place may reach through several parts, a turn and its answer: each is told for itself
  for (const { turn, part, from, to } of parts) {
    let [isFresh, isOther, stood] = [false, false, false];
    for (let line = from; line <= to; line++) {
      if (fresh.has(line)) isFresh = true;
      else if (other.has(line)) isOther = true;
      else if (says(lines[line - 1] ?? "")) stood = true;
    }
    if (!isOther && !(isFresh && turn[part])) continue;
    // new, when every line of it is: an answer written into its empty slot
    const kind = !turn[part] ? "deleted" : isOther || stood ? "changed" : "added";
    told.push({ kind, line: from, many: 1, of: NAMES[part] });
  }
  return told.sort((a, b) => a.line - b.line);
}

/** The line of the first change that lies in a turn; null where none does, as when only a title changed. */
export function firstInTurns(turns: readonly Turn[], told: readonly ToldChange[]): number | null {
  const lines = turns.flatMap((t) => [t.promptLine, t.answerLine]).filter((l) => l !== null);
  const first = Math.min(...lines);
  return told.find((c) => c.line >= first)?.line ?? null;
}

/** What is told of a turn's prompt and of its answer. */
export type InTurn = Partial<Record<Part, ChangeKind>>;

export function changedIn(turn: Turn, told: readonly ToldChange[] | undefined): InTurn {
  // a turn taken out is told at the line it stood under, and is no change of what stands there
  const at = (part: Part, line: number | null) =>
    told?.find((t) => t.line === line && t.of?.[0] === NAMES[part][0])?.kind;
  return { prompt: at("prompt", turn.promptLine), answer: at("answer", turn.answerLine) };
}

/** In a word, beside the part's name. */
export const SAID: Record<ChangeKind, string> = {
  added: "new",
  changed: "changed",
  deleted: "deleted",
};
