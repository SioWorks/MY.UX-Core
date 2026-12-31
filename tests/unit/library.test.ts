import type { PartNotes } from "@myux/kit";
import { describe, expect, test } from "vitest";
import { movedSince } from "../../src/parts/logs/fresh";
import { type Known, look } from "../../src/parts/logs/library";
import { nextNumber } from "../../src/parts/logs/newlog";
import type { Refusal } from "../../src/shared/bridge";

// THE LOGS OF A HOME, LOOKED AT again and again: only a log that changed is read, a few at a time;
// where nothing about them changed the answer is the same one, so that nobody who shows them is
// told; one that cannot be read still stands, with its number.

const LOGS = "brains/Sessions/Book/Prompt Logs";
const at = (n: number) => `${LOGS}/B.${n} - Prompt Log - 0${n}.01.2027 -- Day ${n}.md`;
const text = (n: number, asked = "Go on.") =>
  `---\nsession: B.${n}\n---\n\n## Prompt ${1}:\n${asked}\n\n### Answer ${1}:\n`;

type File = { text: string | Refusal; changed: number; read?: boolean };

/** Notes that answer from these files, and say what was read, and how many at once. */
function home(files: Map<string, File>) {
  const asked = { read: [] as string[], most: 0 };
  let now = 0;
  const notes = {
    brains: { list: async () => ({ ok: true, value: ["Sessions"] }) },
    list: async () => ({
      ok: true,
      value: [...files].map(([path, { changed }]) => ({ path, kind: "note", changed })),
    }),
    read: async (path: string) => {
      asked.read.push(path);
      asked.most = Math.max(asked.most, ++now);
      await new Promise((done) => setTimeout(done, 1));
      now--;
      const file = files.get(path);
      if (!file) return { ok: false, reason: "missing" };
      return file.read === false
        ? { ok: false, reason: file.text }
        : { ok: true, value: { path, text: file.text, version: "" } };
    },
  } as unknown as PartNotes;
  return { notes, asked };
}
const known = (): Known => ({ logs: new Map(), last: null });

describe("the logs, looked at again", () => {
  test("nothing about them changed: the same answer, and no log read again", async () => {
    const files = new Map<string, File>([1, 2].map((n) => [at(n), { text: text(n), changed: n }]));
    files.set("brains/Sessions/Notes.md", { text: "a", changed: 1 });
    const { notes, asked } = home(files);
    const of = known();
    const first = await look(notes, of);
    files.set("brains/Sessions/Notes.md", { text: "b", changed: 2 });
    expect(await look(notes, of)).toBe(first);
    expect(asked.read).toHaveLength(2);

    files.set(at(2), { text: text(2, "Another."), changed: 9 });
    const second = await look(notes, of);
    expect(second).not.toBe(first);
    expect(second?.logs.map((l) => l.said[0]?.ask)).toEqual(["Go on.", "Another."]);
    expect(second?.logs[0]).toBe(first?.logs[0]);
    expect(asked.read).toHaveLength(3);
  });

  test("a summary written beside a log finishes it, without its being read", async () => {
    const files = new Map<string, File>([[at(1), { text: text(1), changed: 1 }]]);
    const { notes, asked } = home(files);
    const of = known();
    expect((await look(notes, of))?.ongoing).toHaveLength(1);
    const summary = "brains/Sessions/Book/Summaries/B.1 - Summary - 01.01.2027 -- Day 1.md";
    files.set(summary, { text: "", changed: 1 });
    const now = await look(notes, of);
    expect(now?.ongoing).toEqual([]);
    expect(now?.logs[0]?.finished).toBe(true);
    expect(asked.read).toHaveLength(1);
  });

  test("one that is no text stands by its name, and its number is not given again", async () => {
    const files = new Map<string, File>([
      [at(1), { text: text(1), changed: 1 }],
      [at(2), { text: "not-text", changed: 2, read: false }],
    ]);
    const { notes } = home(files);
    const of = known();
    const first = await look(notes, of);
    expect(first?.logs[1]).toMatchObject({ session: "B.2", title: "Day 2", filled: 0 });
    expect(nextNumber("B", first?.logs ?? [])).toBe(3);
    expect(await look(notes, of)).toBe(first);
    // mended, it is read
    files.set(at(2), { text: text(2), changed: 2 });
    expect((await look(notes, of))?.logs[1]?.filled).toBe(1);
  });

  test("held by another program for a moment, a log stands as it was read before", async () => {
    const files = new Map<string, File>([[at(1), { text: text(1), changed: 1 }]]);
    const { notes } = home(files);
    const of = known();
    const first = await look(notes, of);
    files.set(at(1), { text: "computer", changed: 2, read: false });
    expect(await look(notes, of)).toBe(first);
    files.set(at(1), { text: text(1, "Saved."), changed: 2 });
    expect((await look(notes, of))?.logs[0]?.said[0]?.ask).toBe("Saved.");
  });

  test("many are read a few at a time, and stand in their own order", async () => {
    const many = Array.from({ length: 60 }, (_, i) => i + 1);
    const { notes, asked } = home(new Map(many.map((n) => [at(n), { text: text(n), changed: n }])));
    const library = await look(notes, known());
    expect(library?.logs.map((l) => l.number)).toEqual(many);
    expect(asked.most).toBeGreaterThan(1);
    expect(asked.most).toBeLessThanOrEqual(8);
  });
});

test("only logs that changed since are asked about", async () => {
  const { notes } = home(new Map([1, 2, 3].map((n) => [at(n), { text: text(n), changed: n }])));
  const logs = (await look(notes, known()))?.logs ?? [];
  expect(movedSince(new Map(), logs)).toHaveLength(3);
  const asked = new Map([
    [at(1), 1],
    [at(2), 1],
  ]);
  expect(movedSince(asked, logs).map((l) => l.number)).toEqual([2, 3]);
});
