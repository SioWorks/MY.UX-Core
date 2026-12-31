import type { Brought, FoundationFile, MySkill, Skill } from "@myux/kit";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import {
  figure,
  isFor,
  type Known,
  onIn,
  readerOf,
  ruleName,
  type Shelf,
  shelvesOf,
  textsIn,
  wordsOf,
} from "./box";
import { type Field, fieldsOf } from "./fields";

// THE LOAD: what an AI reads before the person's first word, by its weight. Every file of the rules is a
// field, and every shelf one made of its skills, a cell for each, as large as its line has words. Bright
// is what was ever opened. What stands under the pointer is said at the foot.

export type Pointed =
  | { of: "rule"; file: FoundationFile }
  | { of: "shelf"; shelf: Laid }
  | { of: "skill"; shelf: Laid; skill: Skill };

/** A shelf as it weighs: with the commands and helpers of its plugin. */
export type Laid = Shelf & { texts: Brought[] };
export const weightOf = ({ skills, texts }: Laid) => wordsOf(skills) + wordsOf(texts);

/** What is read at every start: the rules, and of each shelf the skills an AI has now. */
export function loadOf(box: Known) {
  const ai = readerOf(box);
  const rules = box.rules.filter((f) => f.words);
  const shelves = shelvesOf(box)
    .filter(({ set }) => !set || isFor(set, ai))
    .map(
      (shelf): Laid => ({
        ...shelf,
        skills: shelf.set
          ? onIn(shelf.set)
          : shelf.skills.filter((s) => (s as MySkill).on[ai] === "on"),
        // only Claude knows commands and helpers
        texts: shelf.set && ai === "claude" ? textsIn(shelf.set) : [],
      }),
    )
    .filter((shelf) => weightOf(shelf) > 0);
  return {
    rules,
    shelves,
    skills: shelves.flatMap((s) => s.skills),
    words: [...rules.map((f) => f.words ?? 0), ...shelves.map(weightOf)].reduce((n, w) => n + w, 0),
  };
}

export const nameOf = (skill: Skill) =>
  "folder" in skill ? (skill as MySkill).folder : skill.name;
export const nameOfRule = (file: FoundationFile) => ruleName(file.path);

/** The room a piece has, measured anew whenever it changes. */
function useRoom() {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const at = ref.current;
    if (!at) return;
    const measure = () => setRoom({ width: at.clientWidth, height: at.clientHeight });
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(at);
    return () => sizes.disconnect();
  }, []);
  return [ref, room] as const;
}

/** Between two fields, and between two cells. */
const [GAP, SEAM] = [5, 2];
const placed = ({ x, y, w, h }: Field<unknown>, gap: number, top = 0): CSSProperties => ({
  left: x,
  top: y + top,
  width: Math.max(2, w - gap),
  height: Math.max(2, h - gap),
});
/** A field smaller than this has no name on it; the foot says it. */
const [WIDE, HIGH] = [62, 52];
/** What a name and its number take, over the cells. */
const HEAD = 38;
/** A field no larger than this part of all is left out: it could not be seen. */
const LEAST = 0.002;

const isOpened = (one: Skill | Brought) => "opened" in one && Boolean(one.opened);
/** The cells of one shelf, in a room this large; those that were opened stand first. */
export function Cells({
  shelf,
  width,
  height,
  top = 0,
  named = false,
  onPoint,
  onOpen,
}: {
  shelf: Laid;
  width: number;
  height: number;
  top?: number;
  /** With their names, where there is room. */
  named?: boolean;
  onPoint: (at: Pointed) => void;
  onOpen: (at: Pointed) => void;
}) {
  const cells = fieldsOf(
    [
      ...shelf.skills
        .map((skill) => ({ of: skill as Skill | Brought, weight: skill.lineWords }))
        .sort((a, b) => Number(!isOpened(a.of)) - Number(!isOpened(b.of)) || b.weight - a.weight),
      ...shelf.texts.map((text) => ({ of: text, weight: text.lineWords })),
    ],
    width,
    height,
  );
  return cells.map((cell) => {
    const at: Pointed =
      "at" in cell.of ? { of: "skill", shelf, skill: cell.of } : { of: "shelf", shelf };
    const name = "at" in cell.of ? nameOf(cell.of) : cell.of.name;
    return (
      <button
        key={"at" in cell.of ? cell.of.at : cell.of.file}
        type="button"
        className="toolbox-cell"
        tabIndex={-1}
        aria-label={name}
        data-opened={isOpened(cell.of) ? "" : undefined}
        style={placed(cell, SEAM, top)}
        onPointerEnter={() => onPoint(at)}
        onClick={() => onOpen(at)}
      >
        {named && cell.w > 56 && cell.h > 30 && (
          <span
            className="toolbox-cell-name"
            // over as many lines as there is room for
            style={{ WebkitLineClamp: Math.max(1, Math.floor((cell.h - 12) / 16)) }}
          >
            {name}
          </span>
        )}
      </button>
    );
  });
}

export function Load({
  box,
  pointed,
  onPoint,
  onOpen,
}: {
  box: Known;
  pointed: Pointed | null;
  onPoint: (at: Pointed | null) => void;
  onOpen: (at: Pointed) => void;
}) {
  const [ref, { width, height }] = useRoom();
  const { rules, shelves, words } = loadOf(box);
  const things = [
    ...rules.map((file) => ({ of: { of: "rule", file } as Pointed, weight: file.words ?? 0 })),
    ...shelves.map((shelf) => ({
      of: { of: "shelf", shelf } as Pointed,
      weight: weightOf(shelf),
    })),
  ]
    .filter((t) => t.weight > words * LEAST)
    .sort((a, b) => b.weight - a.weight);
  // the gap at the right and at the foot falls outside the room
  const fields = fieldsOf(things, width + GAP, height + GAP);
  const keyOf = (at: Pointed) => (at.of === "rule" ? at.file.path : at.shelf.id);
  return (
    <div ref={ref} className="toolbox-load" onPointerLeave={() => onPoint(null)}>
      {fields.map((field) => {
        const at = field.of;
        const isNamed = field.w > WIDE && field.h > HIGH;
        const head = isNamed && at.of !== "rule" ? HEAD : 0;
        const name = at.of === "rule" ? nameOfRule(at.file) : at.shelf.name;
        const many =
          at.of === "rule" ? (at.file.words ?? 0) : at.of === "shelf" ? weightOf(at.shelf) : 0;
        return (
          <div
            key={keyOf(at)}
            className="toolbox-field"
            data-kind={at.of === "rule" ? "rules" : "skills"}
            data-away={(pointed && keyOf(pointed) !== keyOf(at)) || undefined}
            style={placed(field, GAP)}
          >
            <button
              type="button"
              className="toolbox-field-name"
              aria-label={`${name}, ${figure(many)} words`}
              onPointerEnter={() => onPoint(at)}
              onFocus={() => onPoint(at)}
              onBlur={() => onPoint(null)}
              onClick={() => onOpen(at)}
            >
              {isNamed && (
                <>
                  <b>{name}</b>
                  <small>{figure(many)}</small>
                </>
              )}
            </button>
            {at.of === "shelf" && (
              <Cells
                shelf={at.shelf}
                width={field.w - GAP + SEAM}
                height={field.h - GAP - head + SEAM}
                top={head}
                onPoint={onPoint}
                onOpen={onOpen}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One plugin alone, as large as there is room: its cells, with their names. */
export function LoadOfOne(props: {
  shelf: Laid;
  onPoint: (at: Pointed | null) => void;
  onOpen: (at: Pointed) => void;
}) {
  const [ref, { width, height }] = useRoom();
  return (
    <div ref={ref} className="toolbox-load" onPointerLeave={() => props.onPoint(null)}>
      <Cells {...props} width={width + SEAM} height={height + SEAM} named />
    </div>
  );
}
