import { Button, usePart } from "@myux/kit";
import { Fragment } from "react";
import { figure, isKnown, type Known, MINE, type Shown, shelvesOf } from "./box";
import { New } from "./New";
import { findSkill, SkillCard } from "./Skill";
import { SetSwitch } from "./Switch";
import { Sign } from "./signs";
import { shelfWords, startOf } from "./Words";

// BESIDE THE SHELVES: what is looked at, said in words, with what can be done about it. With nothing
// pressed, the whole: how much is read before the first word, and what the signs on the shelves mean.

/** The signs that stand on the shelves now, and no other. */
function Legend({ box }: { box: Known }) {
  const shelves = shelvesOf(box);
  const { skills, plugs } = startOf(box);
  const isOff = shelves.some((s) => s.skills.some((k) => !isKnown(s, k)));
  const isOpened = skills.some((s) => s.opened);
  return (
    <ul className="toolbox-legend">
      {skills.length > 0 && (
        <li>
          <i className="toolbox-key" />
          {isOpened ? "a skill, not opened yet" : "a skill"}
        </li>
      )}
      {isOpened && (
        <li>
          <i className="toolbox-key" data-opened="" />
          opened at least once
        </li>
      )}
      {isOff && (
        <li>
          <i className="toolbox-key" data-off="" />
          switched off
        </li>
      )}
      {plugs.some((p) => p.state === "ready") && (
        <li>
          <i className="toolbox-chip" data-state="ready" />a plug, set up
        </li>
      )}
      {plugs.some((p) => p.state === "missing") && (
        <li>
          <i className="toolbox-chip" data-state="missing" />
          not set up yet
        </li>
      )}
      {plugs.some((p) => p.state === "unknown") && (
        <li>
          <i className="toolbox-chip" data-state="unknown" />
          not known
        </li>
      )}
      {box.sets.length > 0 && (
        <li>
          <i className="toolbox-frame" />a plugin: what came together
        </li>
      )}
    </ul>
  );
}

function Start({ box }: { box: Known }) {
  const { rules, lines, said } = startOf(box);
  return (
    <>
      <h2>Before your first word</h2>
      <p className="toolbox-figure">
        {figure(rules + lines)}
        <small>words are read</small>
      </p>
      <div className="toolbox-share" aria-hidden="true">
        {rules > 0 && <i data-kind="rules" style={{ flexGrow: rules }} />}
        {lines > 0 && <i data-kind="skills" style={{ flexGrow: lines }} />}
      </div>
      {said.map((words, i) => (
        <p key={i}>{words}</p>
      ))}
      <Legend box={box} />
    </>
  );
}

export function Side({
  box,
  shown,
  none,
  onShow,
  onMade,
}: {
  box: Known;
  shown: Shown | null;
  /** A sentence was tried, and it opens nothing. */
  none: boolean;
  onShow: (shown: Shown | null) => void;
  onMade: (folder: string) => void;
}) {
  const { skills } = usePart();
  const found = shown?.of === "skill" ? findSkill(box, shown.set, shown.name) : null;
  const shelf = shown?.of === "shelf" ? shelvesOf(box).find((s) => s.id === shown.id) : undefined;
  if (none)
    return (
      <>
        <h2>None</h2>
        <p>The AI goes by your rules alone.</p>
      </>
    );
  if (shown?.of === "new") return <New onMade={onMade} onClose={() => onShow(null)} />;
  if (found && shown?.of === "skill") return <SkillCard box={box} set={shown.set} found={found} />;
  if (!shelf) return <Start box={box} />;
  const isAccount = shelf.place === "In my Claude account";
  return (
    <>
      <header className="toolbox-side-head">
        <span
          className="toolbox-side-sign"
          data-kind={shelf.set ? "plugin" : shelf.id === MINE ? "skills" : "plugs"}
        >
          <Sign of={shelf.set ? "box" : shelf.id === MINE ? "skill" : "plug"} size={21} />
        </span>
        <div>
          <h2>{shelf.name}</h2>
          <small>
            {shelf.set?.kind === "plugin" && "a plugin, "}
            {shelf.place.toLowerCase().replace("claude", "Claude")}
          </small>
        </div>
      </header>
      {shelfWords(box, shelf).map((words, i) => (
        <Fragment key={i}>
          <p>{words}</p>
        </Fragment>
      ))}
      {shelf.set && <SetSwitch set={shelf.set} box={box} words />}
      {isAccount && (
        <Button className="toolbox-lock" onClick={() => void skills?.account()}>
          <Sign of="lock" size={15} />
          switched in Claude
          <Sign of="go" size={14} />
        </Button>
      )}
    </>
  );
}
