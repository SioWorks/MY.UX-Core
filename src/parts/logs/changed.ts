import type { Changed, ChangeKind, ToldChange } from "@myux/kit";
import { parseLog, type Turn } from "./read";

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

export function toldInLog(text: string, changed: readonly Changed[]): ToldChange[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const { turns } = parseLog(text);
  const told: ToldChange[] = [];
  const outside = [...changed];
  for (const { turn, part, from, to } of partsIn(turns, lines.length)) {
    const mine: Changed[] = [];
    for (let i = outside.length - 1; i >= 0; i--) {
      const place = outside[i];
      if (!place || place.line < from || place.line > to) continue;
      mine.push(place);
      outside.splice(i, 1);
    }
    if (!mine.length) continue;
    const fresh = new Set(
      mine.flatMap((c) => (c.kind === "added" ? c.put.map((_, k) => c.line + k) : [])),
    );
    // new, when every line of it is: an answer written into its empty slot
    let kind: ChangeKind = "added";
    if (!turn[part]) kind = "deleted";
    else
      for (let line = from + 1; line <= to; line++)
        if (lines[line - 1]?.trim() && !fresh.has(line)) kind = "changed";
    told.push({ kind, line: from, many: 1, of: NAMES[part] });
  }
  for (const place of outside)
    told.push({
      kind: place.kind,
      line: place.line,
      many: Math.max(1, (place.put.length ? place.put : place.was).filter((l) => l.trim()).length),
      of: ["other line", "other lines"],
    });
  return told.sort((a, b) => a.line - b.line);
}

/** What is told of a turn's prompt and of its answer. */
export type InTurn = Partial<Record<Part, ChangeKind>>;

export function changedIn(turn: Turn, told: readonly ToldChange[] | undefined): InTurn {
  const at = (line: number | null) =>
    line === null ? undefined : told?.find((t) => t.line === line)?.kind;
  return { prompt: at(turn.promptLine), answer: at(turn.answerLine) };
}

/** In a word, beside the part's name. */
export const SAID: Record<ChangeKind, string> = {
  added: "new",
  changed: "changed",
  deleted: "deleted",
};
