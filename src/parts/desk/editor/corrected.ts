import { isolateHistory } from "@codemirror/commands";
import {
  type EditorState,
  type Extension,
  type Range,
  StateEffect,
  StateField,
  Transaction,
} from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import type { Piece } from "@myux/kit";

// A CORRECTION IN THE NOTE: the words being read lie in a moving light; what was corrected is
// underlined where it stands, with the person's own words shown on pointing at it, until it is
// written over or put back. The wrong words fall out of the text and the right ones drop in, as in
// a prompt; the text itself has changed at once. All of it is drawn over the note and never part of
// it, and one step of undo takes the correction back.

/** A place that was corrected: the person's own words there; and while the drop is seen, its turn in it and how much wider the old words were than the new. */
type Place = { from: number; to: number; was: string; turn: number | null; room?: number };
type Now = { reading: { from: number; to: number } | null; places: readonly Place[] };

/** The words sent, from where to where; null once an answer came. */
const readingNow = StateEffect.define<{ from: number; to: number } | null>();
const corrected = StateEffect.define<readonly Place[]>();
/** The drop is over: the words stand still. */
const stillNow = StateEffect.define<null>();

const held = StateField.define<Now>({
  create: () => ({ reading: null, places: [] }),
  update(now, tr) {
    let { reading, places } = now;
    if (tr.docChanged) {
      if (reading) {
        const { from, to } = reading;
        // written into while it is read, it is no longer what was sent
        reading = tr.changes.touchesRange(from, to)
          ? null
          : { from: tr.changes.mapPos(from, 1), to: tr.changes.mapPos(to, -1) };
      }
      places = places.flatMap((p) =>
        tr.changes.touchesRange(p.from, p.to)
          ? []
          : [{ ...p, from: tr.changes.mapPos(p.from, 1), to: tr.changes.mapPos(p.to, -1) }],
      );
    }
    for (const e of tr.effects) {
      if (e.is(readingNow)) reading = e.value;
      if (e.is(corrected)) places = [...places, ...e.value].sort((a, b) => a.from - b.from);
      if (e.is(stillNow)) places = places.map((p) => ({ ...p, turn: null }));
    }
    return reading === now.reading && places === now.places ? now : { reading, places };
  },
});

/** A wrong word on its way out, in no space of its own. */
class Falling extends WidgetType {
  constructor(
    readonly was: string,
    readonly turn: number,
  ) {
    super();
  }
  override eq(other: Falling) {
    return other.was === this.was && other.turn === this.turn;
  }
  toDOM() {
    const place = document.createElement("span");
    place.className = "cm-fell";
    place.ariaHidden = "true";
    const word = place.appendChild(document.createElement("b"));
    word.textContent = this.was;
    word.className = "cm-falls";
    word.style.setProperty("--turn", String(this.turn));
    word.style.setProperty(
      "--lean",
      `${(this.turn % 2 ? 1 : -1) * (9 + ((this.turn * 7) % 11))}deg`,
    );
    return place;
  }
}

function drawn(state: EditorState): DecorationSet {
  const { reading, places } = state.field(held);
  const out: Range<Decoration>[] = [];
  if (reading && reading.from < reading.to)
    out.push(Decoration.mark({ class: "cm-reading" }).range(reading.from, reading.to));
  for (const { from, to, was, turn, room } of places) {
    if (turn !== null && was.trim())
      out.push(Decoration.widget({ widget: new Falling(was, turn), side: -1 }).range(from));
    if (from < to)
      out.push(
        Decoration.mark({
          class: `cm-corrected${turn === null ? "" : " arrives"}`,
          attributes: {
            "data-was": was.trim() || "added",
            ...(was.trim() ? {} : { "data-added": "" }),
            ...(turn === null ? {} : { style: `--turn:${turn};--room:${room ?? 0}px` }),
          },
        }).range(from, to),
      );
  }
  return Decoration.set(out, true);
}

/** What stood corrected in a note when its editor went, by the note's path: another tab opened meanwhile loses none of it. */
const left = new Map<string, { text: string; places: readonly Place[] }>();

/** For the editor of this note; `leave` when it goes. */
export function correctionsOf(path: string): Extension {
  return [
    held.init((state) => {
      const was = left.get(path);
      const places = was && was.text === state.doc.toString() ? was.places : [];
      return { reading: null, places: places.map((p) => ({ ...p, turn: null })) };
    }),
    EditorView.decorations.compute([held], drawn),
  ];
}
export function leave(path: string, state: EditorState): void {
  const { places } = state.field(held);
  if (places.length) left.set(path, { text: state.doc.toString(), places });
  else left.delete(path);
}

/** How many places stand corrected. */
export const correctedIn = (state: EditorState): number =>
  state.field(held, false)?.places.length ?? 0;

/** Lays the light over the words that are sent. */
export function read(view: EditorView, from: number, to: number): void {
  view.dispatch({ effects: readingNow.of({ from, to }) });
}

/** Takes the light away; where the words sent stand now, or null when they were written into. */
export function wasRead(view: EditorView): { from: number; to: number } | null {
  const { reading } = view.state.field(held);
  view.dispatch({ effects: readingNow.of(null) });
  return reading;
}

/** How long the drops take to begin, all together and one after another; how long one takes. */
const [SPREAD, STEP, TAKES] = [1800, 120, 1300];

/** How wide words are where these stand in the note. */
function widthAt(view: EditorView, at: number): (words: string) => number {
  const { node } = view.domAtPos(at);
  const around = node instanceof Element ? node : node.parentElement;
  const pen = document.createElement("canvas").getContext("2d");
  if (!pen || !around) return () => 0;
  pen.font = getComputedStyle(around).font;
  return (words) => pen.measureText(words).width;
}

/** Puts a correction in the place of the words it is of, from `at` on: only what differs is written, in one step of undo. */
export function correctIn(view: EditorView, at: number, pieces: readonly Piece[]): void {
  // with motion reduced, and where lines themselves change, the words simply change
  const still =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    pieces.some((p) => p.changed && /\n/.test(p.was + p.is));
  const changes: { from: number; to: number; insert: string }[] = [];
  const places: Place[] = [];
  let [was, is] = [at, at];
  for (const p of pieces) {
    if (p.changed) {
      changes.push({ from: was, to: was + p.was.length, insert: p.is });
      const wide = still ? () => 0 : widthAt(view, was);
      const room = Math.round((wide(p.was) - wide(p.is)) * 10) / 10;
      const turn = still ? null : places.length;
      places.push({ from: is, to: is + p.is.length, was: p.was, turn, room });
    }
    was += p.was.length;
    is += p.is.length;
  }
  if (!changes.length) return;
  const step = Math.min(STEP, SPREAD / places.length);
  view.dom.style.setProperty("--drop-step", `${step}ms`);
  view.dispatch({
    changes,
    effects: corrected.of(places),
    annotations: [isolateHistory.of("full"), Transaction.userEvent.of("input.correct")],
  });
  if (still) return;
  // looked at by the time it is over: the editor may be gone by then, or the words taken back
  setTimeout(
    () => {
      if (view.dom.isConnected) view.dispatch({ effects: stillNow.of(null) });
    },
    places.length * step + TAKES,
  );
}

/** The person's own words again wherever they were corrected; what they wrote since stands. */
export function putMineBack(view: EditorView): void {
  const { places } = view.state.field(held);
  view.dispatch({
    changes: places.map(({ from, to, was }) => ({ from, to, insert: was })),
    userEvent: "input.correct",
  });
}
