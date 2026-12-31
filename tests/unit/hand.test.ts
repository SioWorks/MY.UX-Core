import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useHand } from "../../src/renderer/src/deck/useHand";
import type { Standing } from "../../src/shared/deck";
import { mount, useState } from "./drawn";

// A PIECE LET GO on the deck: it stands where the hand let go of it, however quick the hand was. The
// window's own things are stood in for, and the clock is the test's.

vi.mock("react", () => import("./drawn"));

type Take = ReturnType<typeof useHand>["take"];
type Point = [number, number];

const box = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  left: x,
  top: y,
  width,
  height,
  right: x + width,
  bottom: y + height,
});
const element = () => ({
  style: {},
  dataset: {},
  offsetWidth: 200,
  offsetHeight: 200,
  setAttribute: () => undefined,
  append: () => undefined,
  remove: () => undefined,
  cloneNode: () => null,
  getBoundingClientRect: () => box(0, 0, 200, 200),
});
/** A moment, in which what was set is drawn. */
const drawn = () => new Promise((done) => setTimeout(done));

let clock = 0;
let page: EventTarget;
beforeEach(() => {
  clock = 1000;
  page = new EventTarget();
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("window", page);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // the hand is quicker than the window draws: no frame comes between
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.stubGlobal("document", {
    // the tray, over the deck
    querySelector: () => ({ getBoundingClientRect: () => box(0, 0, 900, 100) }),
    createElement: element,
    body: element(),
    documentElement: element(),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Three small pieces in a row, 216 points from one to the next: the first is carried this way, a step every so many milliseconds, and let go right after the last. */
async function carried(way: Point[], every: number): Promise<string[]> {
  const pieces = ["a", "b", "c"].map((part): Standing => ({ part, name: part, sizes: ["s"] }));
  const [first] = pieces;
  let put = pieces;
  let shown: string[] = [];
  let take: Take | undefined;
  const ground = {
    offsetLeft: 0,
    offsetTop: 0,
    getBoundingClientRect: () => box(0, 200, 632, 200),
    closest: () => null,
    querySelectorAll: () =>
      shown.map((piece, i) => ({
        dataset: { piece },
        offsetLeft: i * 216,
        offsetTop: 0,
        offsetWidth: 200,
        offsetHeight: 200,
      })),
  } as unknown as HTMLElement;
  mount(() => {
    const [trying, setTrying] = useState<Standing[] | null>(null);
    const standing = trying ?? pieces;
    shown = standing.map((p) => p.part);
    ({ take } = useHand({
      ground: { current: ground },
      standing,
      onTry: setTrying,
      onPut: (next) => {
        put = next;
      },
    }));
  });
  if (!take || !first) throw new Error("nothing was drawn");
  const press = { button: 0, clientX: 50, clientY: 300 } as Parameters<Take>[0];
  take(press, first, element() as unknown as HTMLElement);
  const tell = (type: string, [clientX, clientY]: Point) =>
    page.dispatchEvent(Object.assign(new Event(type), { clientX, clientY }));
  for (const to of way) {
    clock += every;
    tell("pointermove", to);
    await drawn();
  }
  tell("pointerup", way.at(-1) ?? [0, 0]);
  await drawn();
  return put.map((p) => p.part);
}

const TAKEN: Point = [60, 300];
const BEHIND_B: Point = [380, 300];
const BEHIND_C: Point = [600, 300];

test("a piece stands where the hand let go of it, a slow hand and a quick one", async () => {
  expect(await carried([TAKEN, BEHIND_B, BEHIND_C], 200)).toEqual(["b", "c", "a"]);
  expect(await carried([TAKEN, BEHIND_B, BEHIND_C], 20)).toEqual(["b", "c", "a"]);
  // over the tray it is off the deck
  expect(await carried([TAKEN, BEHIND_B, [380, 50]], 20)).toEqual(["b", "c"]);
});
