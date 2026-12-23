import { beforeEach, describe, expect, test } from "vitest";
import { changeDraft, type Draft, draft, tellDraft } from "../../src/parts/logs/place";

// A NEW LOG BEFORE IT IS MADE, one for each brain of each home: made while another brain is open,
// it lets go of itself alone, and what is typed while it is made is not taken.

const of = (home: string, brain: string): Draft => ({
  home,
  brain,
  series: null,
  name: "Book",
  letters: null,
  model: "An AI",
  prompt: "",
  add: [],
  out: [],
  reads: [],
  touched: false,
  busy: false,
  refused: null,
});
const HOME = "/one/MY.UX";
const write = (d: Draft, prompt: string) => {
  draft.set(d);
  changeDraft({ prompt });
};

describe("the drafts of new logs", () => {
  beforeEach(() => {
    for (const brain of ["Sessions", "Work"]) draft.drop(of(HOME, brain));
    draft.set(null);
  });

  test("each brain has its own, and so has another home of the same name", () => {
    write(of(HOME, "Sessions"), "The first.");
    write(of(HOME, "Work"), "The second.");
    expect(draft.of(HOME, "Sessions")?.prompt).toBe("The first.");
    expect(draft.of(HOME, "Work")?.prompt).toBe("The second.");
    expect(draft.of("/two/MY.UX", "Sessions")).toBeNull();
  });

  test("made while another brain's stands on the page: only its own goes", () => {
    write(of(HOME, "Sessions"), "The first.");
    const making = draft.get() as Draft;
    tellDraft(making, { busy: true, refused: null });
    write(of(HOME, "Work"), "The second.");
    tellDraft(making, { busy: false, refused: "Refused." });
    expect(draft.get()?.refused).toBeNull();
    expect(draft.drop(making)).toBe(false);
    expect(draft.of(HOME, "Sessions")).toBeNull();
    expect(draft.get()?.prompt).toBe("The second.");
    expect(draft.of(HOME, "Work")?.prompt).toBe("The second.");
  });

  test("while it is made, nothing is typed into it", () => {
    write(of(HOME, "Sessions"), "The first.");
    const making = draft.get() as Draft;
    tellDraft(making, { busy: true, refused: null });
    changeDraft({ prompt: "Too late." });
    expect(draft.get()?.prompt).toBe("The first.");
    expect(draft.drop(making)).toBe(true);
    expect(draft.get()).toBeNull();
  });
});
