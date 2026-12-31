import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { readNote, saveNote } from "../../src/main/notes/notes";
import { useOpenNote } from "../../src/parts/desk/useOpenNote";
import type { Change, Looked, Result } from "../../src/shared/bridge";

// THE NOTE THAT IS OPEN, on real files and without a window: React is stood in for, so that the check
// says when the page is drawn. What it holds: a key pressed as a text from disk comes in is never laid
// over it; of two notes asked for the last one opens; a file that is again as it was read is no change.

/** React, as much of it as this needs: what a drawing keeps, and a page drawn when the check says so. */
const page = vi.hoisted(() => {
  let kept: { value: unknown; deps?: readonly unknown[] }[] = [];
  let at = 0;
  let draw = () => {};
  const slot = (make: () => { value: unknown; deps?: readonly unknown[] }) => {
    kept[at] ??= make();
    return kept[at++] as { value: unknown; deps?: readonly unknown[] };
  };
  const isSame = (a?: readonly unknown[], b?: readonly unknown[]) =>
    a?.length === b?.length && a?.every((x, i) => Object.is(x, b?.[i]));
  return {
    show<T>(hook: () => T): { now: T } {
      kept = [];
      const shown = {} as { now: T };
      draw = () => {
        at = 0;
        shown.now = hook();
      };
      draw();
      return shown;
    },
    draw: () => draw(),
    react: {
      useState(first: unknown) {
        const s = slot(() => ({ value: typeof first === "function" ? first() : first }));
        return [
          s.value,
          (next: unknown) => {
            s.value = typeof next === "function" ? next(s.value) : next;
          },
        ];
      },
      useRef: (first: unknown) => slot(() => ({ value: { current: first } })).value,
      useCallback(run: unknown, deps: readonly unknown[]) {
        const s = slot(() => ({ value: run, deps }));
        if (!isSame(s.deps, deps)) Object.assign(s, { value: run, deps });
        return s.value;
      },
      useEffect(run: () => void, deps: readonly unknown[]) {
        const s = slot(() => ({ value: null }));
        if (isSame(s.deps, deps)) return;
        s.deps = deps;
        run();
      },
      useContext: () => [],
    },
  };
});
vi.mock("react", async (real) => ({ ...(await real<object>()), ...page.react }));
vi.mock("react-dom", async (real) => ({
  ...(await real<object>()),
  flushSync(change: () => void) {
    change();
    page.draw();
  },
}));

let home: string;
const file = (name: string) => path.join(home, "brains", "A", `${name}.md`);
const at = (name: string) => `brains/A/${name}.md`;
beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "my-ux-open-"));
  mkdirSync(path.join(home, "brains", "A"), { recursive: true });
  const held = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(home, { recursive: true, force: true });
});

const told = <T>(asked: Promise<T>): Promise<Result<T>> =>
  asked.then(
    (value) => ({ ok: true, value }),
    (error) => ({ ok: false, reason: error.reason ?? "computer" }),
  );

function open() {
  const said: string[] = [];
  /** Notes whose reading is held back until the check lets it go. */
  const held = new Map<string, Promise<void>>();
  let tell: (change: Change) => void = () => {};
  /** Ends when what a change on disk set off is over. */
  let working: Promise<unknown> = Promise.resolve();
  const read = (relative: string) => {
    const asked = told(readNote(home, relative));
    working = asked;
    return asked;
  };
  const notes = {
    read,
    look: async (relative: string): Promise<Result<Looked>> => {
      await held.get(relative);
      return told(readNote(home, relative).then((n) => ({ ...n, was: n.text })));
    },
    save: (relative: string, text: string, version: string | null) =>
      told(saveNote(home, relative, text, version)),
    list: () => told(Promise.resolve([])),
    onChange: (hear: typeof tell) => {
      tell = hear;
      return () => {};
    },
  } as unknown as Parameters<typeof useOpenNote>[0]["notes"];
  const say = (words: string) => void said.push(words);
  const nothing = () => {};
  const homeKey = home;
  const note = page.show(() =>
    useOpenNote({ notes, homeKey, say, markSeen: nothing, onRead: nothing, onSaved: nothing }),
  );
  return {
    said,
    held,
    note,
    /** The note as it is known, whether drawn already or not. */
    stands: () => note.now.openRef.current,
    /** Opened, and drawn by the time anything else happens. */
    async opens(name: string) {
      await note.now.readInto(at(name));
      page.draw();
    },
    /** Another program writes the file, or takes it away, and the watch tells of it. */
    async outside(name: string, text: string | null) {
      if (text === null) rmSync(file(name));
      else writeFileSync(file(name), text);
      tell({ path: at(name), exists: text !== null });
      await working;
      await new Promise((done) => setImmediate(done));
    },
    /** A letter typed into what the page shows, by the page as it is drawn. */
    letter() {
      note.now.type(`${note.now.open?.text}x`);
      page.draw();
    },
  };
}

describe("a key pressed as a text from disk comes in", () => {
  test("another program wrote: it is typed into the new text, and nothing is written over", async () => {
    writeFileSync(file("a"), "One.");
    const { note, opens, outside, letter } = open();
    await opens("a");
    await outside("a", "One.\nThe answer.");
    letter();
    await note.now.save();
    expect(readFileSync(file("a"), "utf8")).toBe("One.\nThe answer.x");
  });

  test("another note opens: it is typed into that one, and none has the other's words", async () => {
    writeFileSync(file("a"), "Note A.");
    writeFileSync(file("b"), "Note B.");
    const { note, opens, letter } = open();
    await opens("a");
    await note.now.readInto(at("b"));
    letter();
    await note.now.save();
    expect(readFileSync(file("b"), "utf8")).toBe("Note B.x");
    expect(readFileSync(file("a"), "utf8")).toBe("Note A.");
  });
});

test("of two notes asked for, the last one opens, whichever is read first", async () => {
  writeFileSync(file("slow"), "Slow.");
  writeFileSync(file("quick"), "Quick.");
  const { note, held, stands } = open();
  let letGo = () => {};
  held.set(at("slow"), new Promise((done) => (letGo = done)));
  const first = note.now.readInto(at("slow"));
  await note.now.readInto(at("quick"));
  letGo();
  await first;
  expect(stands()?.path).toBe(at("quick"));
});

describe("with words typed and not saved", () => {
  const typed = async () => {
    writeFileSync(file("a"), "One.");
    const desk = open();
    await desk.opens("a");
    desk.letter();
    return desk;
  };

  test("the file another, and then as it was read again: no choice is asked for any more", async () => {
    const { outside, stands, note } = await typed();
    await outside("a", "Another branch.");
    expect(stands()).toMatchObject({ text: "One.x", disk: "changed" });
    await outside("a", "One.");
    expect(stands()).toMatchObject({ text: "One.x", saved: "One.", disk: "same" });
    await note.now.save();
    expect(readFileSync(file("a"), "utf8")).toBe("One.x");
  });

  test("the file gone, and there again as it was: the same", async () => {
    const { outside, stands, note } = await typed();
    await outside("a", null);
    expect(stands()).toMatchObject({ disk: "gone", version: null });
    await outside("a", "One.");
    expect(stands()).toMatchObject({ text: "One.x", disk: "same" });
    await note.now.save();
    expect(readFileSync(file("a"), "utf8")).toBe("One.x");
  });

  test("the file another: it waits, and nothing is written over", async () => {
    const { outside, stands, note } = await typed();
    await outside("a", "One, from outside.");
    await note.now.save();
    expect(stands()).toMatchObject({ text: "One.x", disk: "changed" });
    expect(readFileSync(file("a"), "utf8")).toBe("One, from outside.");
  });
});
