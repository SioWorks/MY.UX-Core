import { Button, type MySkill, type PieceOffer, type TileSize, Title, usePart } from "@myux/kit";
import { type ReactNode, useMemo, useState } from "react";
import {
  figure,
  isOn,
  type Known,
  MINE,
  onIn,
  placeOf,
  plural,
  type Shelf,
  type Shown,
  shelvesOf,
  shownOf,
  textsIn,
  useToolbox,
  wordsOf,
} from "./box";
import {
  type Laid,
  Load,
  LoadOfOne,
  loadOf,
  nameOf,
  nameOfRule,
  type Pointed,
  weightOf,
} from "./Load";
import { SkillSwitch } from "./Switch";
import { Sign } from "./signs";
import "./tile.css";

// THE TOOLBOX ON THE DECK: the load — all that an AI reads before the person's first word, as
// fields by their weight, in three sizes. The person's own skills can stand there alone, each with its
// switch, and so can every plugin. A press leads to its place in the page.

/** What the toolbox has for the deck: the whole load, the person's own, and every plugin that brought skills. */
export function useToolboxPieces(): PieceOffer[] | null {
  const { box } = useToolbox();
  return useMemo(
    () =>
      box && [
        { name: "Everything it reads" },
        { of: MINE, name: "My own skills" },
        // kept in the home by its name: that can be read there, and holds on another computer
        ...[...new Set(box.sets.filter((s) => s.skills.length).map((s) => s.name))].map((name) => ({
          of: name,
          name,
        })),
      ],
    [box],
  );
}

/** How often these were opened, where Claude keeps count. */
function openedOf(skills: Shelf["skills"]): ReactNode {
  if (!skills.length || skills.some((s) => s.opened === null)) return null;
  const n = skills.filter((s) => s.opened).length;
  return (
    <>
      <b>{n || "None"}</b> of {plural(skills.length, "skill")} {n === 1 ? "was" : "were"} ever
      opened
    </>
  );
}
const often = (n: number | null, never = "not opened yet") =>
  n === null ? null : n === 0 ? never : n === 1 ? "opened once" : `opened ${figure(n)} times`;

/** What stands under the pointer, in a few words. */
function said(at: Pointed): ReactNode {
  if (at.of === "rule")
    return (
      <>
        <b>{nameOfRule(at.file)}</b> your rule, read in full, {figure(at.file.words ?? 0)} words
      </>
    );
  if (at.of === "shelf")
    return (
      <>
        <b>{at.shelf.name}</b>{" "}
        {[
          at.shelf.skills.length && plural(at.shelf.skills.length, "skill"),
          at.shelf.texts.length &&
            plural(at.shelf.texts.length, "command or helper", "commands and helpers"),
          plural(weightOf(at.shelf), "word"),
        ]
          .filter(Boolean)
          .join(", ")}
      </>
    );
  const { skill } = at;
  const times = often(skill.opened);
  return (
    <>
      <b>{nameOf(skill)}</b> {at.shelf.set ? at.shelf.name : "my own"},{" "}
      {plural(skill.lineWords, "word")}
      {times && `, ${times}`}
    </>
  );
}

const Signs = ({ rules, opened }: { rules: boolean; opened: boolean }) => (
  <span className="toolbox-tile-signs">
    {rules && <i data-kind="rules">rules</i>}
    <i data-kind="skills">skills</i>
    {opened && <i data-kind="opened">opened</i>}
  </span>
);

function Whole({
  box,
  size,
  onOpen,
}: {
  box: Known;
  size: TileSize;
  onOpen: (at: Pointed) => void;
}) {
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const { rules, skills, words } = loadOf(box);
  const total = (
    <>
      <b>{figure(words)}</b> words before your first one
    </>
  );
  return (
    <div className="toolbox-tile" data-size={size}>
      {size !== "s" && (
        <header>
          <p className="toolbox-tile-total">{total}</p>
          <Signs rules={rules.length > 0} opened={skills.some((s) => s.opened)} />
        </header>
      )}
      <Load box={box} pointed={pointed} onPoint={setPointed} onOpen={onOpen} />
      <footer>{pointed ? said(pointed) : size === "s" ? total : openedOf(skills)}</footer>
    </div>
  );
}

/** A plugin alone: what it weighs, and what of it was ever opened. */
function One({
  shelf,
  size,
  onOpen,
}: {
  shelf: Laid;
  size: TileSize;
  onOpen: (at: Pointed | null) => void;
}) {
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const isOff = shelf.set ? !shelf.set.enabled : false;
  const words = figure(weightOf(shelf));
  return (
    <div className="toolbox-tile" data-size={size} data-off={isOff || undefined}>
      <header>
        <button type="button" className="toolbox-tile-name" onClick={() => onOpen(null)}>
          <Sign of="box" size={17} />
          {shelf.name}
        </button>
        {size !== "s" && (
          <p className="toolbox-tile-total">
            <b>{words}</b> {isOff ? "words, switched off" : "words in every session"}
          </p>
        )}
      </header>
      {size === "s" ? (
        <div className="toolbox-tile-one">
          <b>{words}</b>
          <small>{isOff ? "words, switched off" : "words in every session"}</small>
          <span>
            {shelf.skills.map((s) => (
              <i key={s.name} className="toolbox-key" data-opened={s.opened ? "" : undefined} />
            ))}
          </span>
        </div>
      ) : (
        <LoadOfOne shelf={shelf} onPoint={setPointed} onOpen={onOpen} />
      )}
      <footer>{pointed ? said(pointed) : openedOf(shelf.skills)}</footer>
    </div>
  );
}

/** How many of one's own a size has room for. */
const MOST: Record<TileSize, number> = { s: 3, m: 6, l: 8 };

/** How a skill of one's own stands, in a few words. */
const standing = (skill: MySkill) =>
  skill.fault
    ? "no AI would open it like this"
    : isOn(skill)
      ? ["on", often(skill.opened)].filter(Boolean).join(", ")
      : "off";

/** The person's own skills, each with its switch. */
function MyOwn({ box, size, onShow }: { box: Known; size: TileSize; onShow: (at: Shown) => void }) {
  const all = box.mine;
  const some = all.slice(0, MOST[size]);
  const make = <Button onClick={() => onShow({ of: "add", kind: "skills" })}>+ Add a skill</Button>;
  if (!all.length)
    return (
      <div className="toolbox-tile" data-size={size}>
        <Title>A skill is something you explain once.</Title>
        <div>{make}</div>
      </div>
    );
  return (
    <div
      className="toolbox-tile"
      data-size={size}
      data-close={(size === "s" && all.length > 2) || undefined}
    >
      <header>
        <p className="toolbox-tile-label">My own skills</p>
      </header>
      <ul className="toolbox-tile-own">
        {some.map((skill) => (
          <li key={skill.folder}>
            <button
              type="button"
              onClick={() => onShow({ of: "skill", set: null, name: skill.folder })}
            >
              <span className="toolbox-tile-sign">
                <Sign of="skill" size={18} />
              </span>
              <span>
                <b>{skill.folder}</b>
                <small>{standing(skill)}</small>
              </span>
            </button>
            <SkillSwitch skill={skill} box={box} />
          </li>
        ))}
      </ul>
      <footer>
        {all.length > some.length ? (
          <button
            type="button"
            className="toolbox-tile-more"
            onClick={() => onShow({ of: "kind", kind: "skills" })}
          >
            and {all.length - some.length} more
          </button>
        ) : (
          <span>
            <b>{all.length}</b> {all.length === 1 ? "skill" : "skills"},{" "}
            {all.some(isOn) ? (
              <>
                <b>{figure(wordsOf(all.filter(isOn)))}</b> words
              </>
            ) : (
              "switched off"
            )}
          </span>
        )}
        {make}
      </footer>
    </div>
  );
}

export function ToolboxTile({ size, of }: { size: TileSize; of?: string }) {
  const { open, showNote } = usePart();
  const { box } = useToolbox();
  if (!box) return null;
  const show = (shown: Shown) => open(undefined, placeOf(shown));
  /** To the place in the page; a rule opens where notes are shown. */
  const go = (at: Pointed) => {
    if (at.of === "skill")
      show({ of: "skill", set: at.shelf.set?.id ?? null, name: nameOf(at.skill) });
    else if (at.of === "shelf") show(shownOf(at.shelf));
    else if (at.file.inside && showNote) showNote.open(at.file.path);
    else open();
  };
  if (of === undefined) return <Whole box={box} size={size} onOpen={go} />;
  if (of === MINE) return <MyOwn box={box} size={size} onShow={show} />;
  const shelf = shelvesOf(box).find((s) => s.set?.name === of && s.skills.length > 0);
  if (!shelf?.set) return <Title>It isn't there any more.</Title>;
  const laid = { ...shelf, skills: onIn(shelf.set), texts: textsIn(shelf.set) };
  return <One shelf={laid} size={size} onOpen={(at) => (at ? go(at) : show(shownOf(shelf)))} />;
}
