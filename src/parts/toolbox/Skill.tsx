import {
  type Skill as AnySkill,
  Button,
  type MySkill,
  SKILL_FILE,
  SKILLS,
  usePart,
} from "@myux/kit";
import { figure, type Known, mineOf, reachOf, setOf, shelvesOf, usedBy } from "./box";
import { Chip } from "./Shelves";
import { SetSwitch, SkillSwitch, shortcutsOf } from "./Switch";
import { Sign } from "./signs";

// A SKILL OPENED, beside the shelves: what it is for, how it goes, what it can reach and what lies with
// it, what it costs, and its switch.

/** The skill a place in the page names, and whether an AI has it now. */
export function findSkill(box: Known, set: string | null, name: string) {
  if (set === null) {
    const own = mineOf(box, name);
    return own ? { skill: own as AnySkill, own, on: Object.values(own.on).includes("on") } : null;
  }
  const its = setOf(box, set);
  const skill = its?.skills.find((s) => s.name === name);
  return skill && its ? { skill, own: null, on: its.enabled } : null;
}

const FAULT: Record<NonNullable<MySkill["fault"]>, string> = {
  "no-line": "It has no line that says when it is for, so no AI would ever open it.",
  name: "Its name at the top is not its folder's, or not one an AI takes: small letters, numbers, and strokes between them.",
  unread: `Its ${SKILL_FILE} cannot be read.`,
};

export function SkillCard({
  box,
  set,
  found: { skill, own, on },
}: {
  box: Known;
  set: string | null;
  found: NonNullable<ReturnType<typeof findSkill>>;
}) {
  const { showNote, skills } = usePart();
  const its = setOf(box, set);
  const shelf = shelvesOf(box).find((s) => (its ? s.id === its.id : s.set === null));
  const reach = shelf ? reachOf(box, shelf, skill) : [];
  const files = usedBy(skill);
  const shortcuts = own ? shortcutsOf(own) : [];
  return (
    <article
      className="toolbox-card"
      data-off={!on || undefined}
      aria-label={own?.folder ?? skill.name}
    >
      <header className="toolbox-side-head">
        <span className="toolbox-side-sign" data-kind="skills">
          <Sign of="skill" size={21} />
        </span>
        <div>
          <h2>{own?.folder ?? skill.name}</h2>
          <small>
            {own
              ? `in my home, ${SKILLS}/`
              : `came with ${its?.kind === "app" ? "the " : ""}${its?.name}`}
          </small>
        </div>
      </header>
      <div className="toolbox-do">
        {own && <SkillSwitch skill={own} box={box} words />}
        {its?.where === "computer" && <SetSwitch set={its} box={box} words />}
        {its?.where === "account" && (
          <Button className="toolbox-lock" onClick={() => void skills?.account()}>
            <Sign of="lock" size={15} />
            switched in Claude
            <Sign of="go" size={14} />
          </Button>
        )}
        {own && showNote && (
          <Button onClick={() => showNote.open(`${SKILLS}/${own.folder}/${SKILL_FILE}`)}>
            Open in the {showNote.where}
          </Button>
        )}
      </div>
      {own?.fault && <p className="toolbox-fault">{FAULT[own.fault]}</p>}
      {skill.line && <p className="toolbox-line">{skill.line}</p>}
      {skill.steps.length > 0 && (
        <ol className="toolbox-steps">
          {skill.steps.map((step) => (
            <li key={step} className="toolbox-step">
              {step}
            </li>
          ))}
        </ol>
      )}
      {(reach.length > 0 || files.length > 0) && (
        <section className="toolbox-uses" aria-label="Uses">
          <h3>Uses</h3>
          {reach.length > 0 && (
            <p className="toolbox-reach">
              {reach.map((group) => (
                <span key={group.map((s) => s.name).join()}>
                  {group.map((socket, i) => (
                    <span key={socket.name}>
                      {i > 0 && <small>or</small>}
                      <Chip socket={socket} />
                    </span>
                  ))}
                </span>
              ))}
            </p>
          )}
          <ul>
            {files.map(({ kind, name, how }) => (
              <li key={`${kind}:${name}`}>
                <Sign of={kind} size={15} />
                <b>{name}</b>
                <small>{how}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer className="toolbox-foot">
        <span>
          <b>{figure(skill.lineWords)}</b> words at every start
        </span>
        <span>
          <b>{figure(skill.words)}</b> when it opens
        </span>
        {skill.opened !== null && (
          <span>
            {skill.opened === 0
              ? "not opened yet"
              : skill.opened === 1
                ? "opened once"
                : `opened ${figure(skill.opened)} times`}
          </span>
        )}
        {shortcuts.map((at) => (
          <span key={at}>
            shortcut at <code>{at}</code>
          </span>
        ))}
      </footer>
    </article>
  );
}
