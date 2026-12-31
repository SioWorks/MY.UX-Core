import { lastWritten, parseLog, type Turn, trimBlank } from "./read";

// WRITING A PROMPT INTO ITS SLOT, by the rules for logs: into the next slot and no other, exactly
// as written; ten more slots when the last one is written into. Everything else in the log stays
// letter for letter — and a prompt that would hide or make a turn, as an open code fence does, is
// not taken. Pure: the Desk keeps the text and saves it, the checks test this.

/** How many slots a log grows by when its last is written into. */
export const GROWTH = 10;

/** Why a prompt cannot stand in a log as it is. */
export const HIDES =
  "a code block is still open, or a line looks like one of the log's own headings. That would hide the turns after it.";

/** The turn to write in: the last one written while its answer is still to come, else the first slot there is after it. */
export function openTurn(turns: Turn[]): number {
  const last = lastWritten(turns);
  const t = turns.find((x) => x.n === last);
  if (t?.prompt && !t.answer) return last;
  return turns.find((x) => x.n > last)?.n ?? last + 1;
}

/** Empty slots, as the rules write them. */
export function slots(from: number, to: number): string[] {
  const lines: string[] = [];
  for (let n = from; n <= to; n++) lines.push(`## Prompt ${n}:`, "", `### Answer ${n}:`, "");
  return lines;
}

/** The log with this prompt in turn `n`, or null when it would break the log. */
export function writePrompt(source: string, n: number, words: string): string | null {
  const prompt = trimBlank(words.replace(/\r\n?/g, "\n").split("\n"));
  const before = parseLog(source).turns;
  // each line keeps its own ending: a file from Windows stays one
  const end = source.includes("\r\n") ? "\r" : "";
  let lines = source.split("\n");
  const highest = before.at(-1)?.n ?? 0;
  if (!before.some((t) => t.n === n)) {
    if (n !== highest + 1) return null;
    while (lines.length && !lines.at(-1)?.trim()) lines.pop();
    lines = [...lines, end, ...slots(n, highest + GROWTH).map((l) => l + end)];
  } else if (n === highest && prompt) {
    while (lines.length && !lines.at(-1)?.trim()) lines.pop();
    lines = [...lines, end, ...slots(n + 1, n + GROWTH).map((l) => l + end)];
  }
  // a slot whose first heading was lost, as an edit of an AI's may lose it, is given it again
  const slot = parseLog(lines.join("\n")).turns.find((t) => t.n === n);
  if (prompt && slot?.answerLine && slot.promptLine === null)
    lines.splice(slot.answerLine - 1, 0, `## Prompt ${n}:${end}`, end);
  const turns = parseLog(lines.join("\n")).turns;
  const at = turns.find((t) => t.n === n)?.promptLine;
  if (!at) return prompt ? null : source;
  const headings = turns.flatMap((t) => [t.promptLine, t.answerLine]).filter((l) => l !== null);
  const next = Math.min(...headings.filter((l) => l > at), lines.length + 1);
  const body = prompt ? [...prompt.split("\n"), ""] : [""];
  const text = [
    ...lines.slice(0, at - 1),
    `## Prompt ${n}:${end}`,
    ...body.map((l) => l + end),
    ...lines.slice(next - 1),
  ].join("\n");
  // read back: this prompt in its slot, and every other turn as it was
  const after = parseLog(text).turns;
  const whole =
    after.length === turns.length &&
    after.every((t, i) => {
      const was = turns[i];
      return (
        t.n === was?.n && t.answer === was.answer && t.prompt === (t.n === n ? prompt : was.prompt)
      );
    });
  return whole ? text : null;
}

/**
 * What was typed into a log's box and is not saved, laid into the log as an AI has written it since.
 * Null where the person has to choose: more than the box was changed, or its slot is no longer the
 * one it was.
 */
export function carried(saved: string, typed: string, now: string): string | null {
  const was = parseLog(saved).turns;
  const n = openTurn(was);
  const inSlot = (turns: Turn[]) => turns.find((t) => t.n === n)?.prompt ?? "";
  const prompt = inSlot(parseLog(typed).turns);
  if (writePrompt(saved, n, prompt) !== typed) return null;
  const { turns } = parseLog(now);
  if (openTurn(turns) !== n || inSlot(turns) !== inSlot(was)) return null;
  return writePrompt(now, n, prompt);
}
