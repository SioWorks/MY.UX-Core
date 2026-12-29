import { Button, type MySkill, usePart } from "@myux/kit";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  figure,
  isKnown,
  type Known,
  linesFor,
  MINE,
  plural,
  reachOf,
  type Shelf,
  type Shown,
  type Socket,
  shelvesOf,
  THERE,
} from "./box";
import { SkillSwitch } from "./Switch";
import { Sign, type SignOf } from "./signs";
import { type Wire, Wires } from "./Wires";

// THE SHELVES (take A of the overview): the rules on top; under them two lanes, one for each kind, skills
// and plugs. A row for everything that lies in one place; a plugin is a frame across both lanes, for it
// brought both. Pressed, a row opens like a drawer: each skill on a line of its own, and beside it what it
// can reach. That line is the link.

type Kind = "rules" | "skills" | "plugs";
const KINDS: Record<Kind, { sign: SignOf; name: string; what: string }> = {
  rules: { sign: "rules", name: "Rules", what: "read whole, at every start" },
  skills: { sign: "skill", name: "Skills", what: "known by a line, opened when one fits" },
  plugs: { sign: "plug", name: "Plugs", what: "the way to other programs" },
};

function Head({ kind, children }: { kind: Kind; children?: ReactNode }) {
  const { sign, name, what } = KINDS[kind];
  return (
    <h2 className="toolbox-kind" data-kind={kind}>
      <span className="toolbox-kind-sign">
        <Sign of={sign} />
      </span>
      {name}
      <small>{what}</small>
      {children && <span className="toolbox-kind-end">{children}</span>}
    </h2>
  );
}

const SAID: Record<Socket["state"], string> = {
  ready: "set up",
  missing: "not set up yet",
  unknown: "whether it is set up, nobody says",
  program: "a program, called without a plug",
};
export const Chip = ({ socket, wire, led }: { socket: Socket; wire?: string; led?: boolean }) => (
  <span
    className="toolbox-chip"
    data-state={socket.state}
    data-name={socket.name}
    data-wire={wire}
    // the one that a plug looked at leads to as well
    data-led={led ? "" : undefined}
    title={`${socket.name}, ${SAID[socket.state]}`}
  >
    {socket.name}
  </span>
);

/** The most lines a drawer opens with; the rest is a press away. */
const FIRST = 8;
/** A skill with more programs than these names the first of them. */
const MOST = 4;

function Drawer({
  box,
  shelf,
  shown,
  onShow,
}: {
  box: Known;
  shelf: Shelf;
  shown: Shown;
  onShow: (shown: Shown) => void;
}) {
  const [whole, setWhole] = useState(false);
  const chosen = shown.of === "skill" ? shown.name : null;
  const nameOf = (skill: Shelf["skills"][number]) =>
    shelf.set ? skill.name : (skill as MySkill).folder;
  // those with a plug first, then those that were opened: what says something stands on top
  const all = [...shelf.skills].sort(
    (a, b) =>
      Number(b.wants.length > 0) - Number(a.wants.length > 0) ||
      Number((b.opened ?? 0) > 0) - Number((a.opened ?? 0) > 0),
  );
  const some =
    whole || all.length <= FIRST + 1
      ? all
      : [
          ...all.slice(0, FIRST),
          // the one that is looked at is always among them
          ...all.slice(FIRST).filter((s) => nameOf(s) === chosen),
        ];
  const used = new Set(shelf.skills.flatMap((s) => s.wants.flat()));
  const left = shelf.sockets.filter((s) => s.state !== "program" && !used.has(s.name));
  return (
    <ul className="toolbox-drawer" aria-label={`Skills of ${shelf.name}`}>
      {some.map((skill) => {
        const name = nameOf(skill);
        const reach = reachOf(box, shelf, skill);
        return (
          <li key={name} data-now={name === chosen || undefined}>
            <div className="toolbox-drawer-one">
              <button
                type="button"
                className="toolbox-drawer-skill"
                aria-pressed={name === chosen}
                onClick={() => onShow({ of: "skill", set: shelf.set?.id ?? null, name })}
              >
                <i
                  className="toolbox-key"
                  data-opened={skill.opened ? "" : undefined}
                  data-off={isKnown(shelf, skill) ? undefined : ""}
                />
                {name}
              </button>
              {!shelf.set && <SkillSwitch skill={skill as MySkill} box={box} />}
            </div>
            <span className="toolbox-reach">
              {reach.slice(0, MOST).map((group) => (
                <span key={group.map((s) => s.name).join()}>
                  {group.map((socket, i) => (
                    <span key={socket.name}>
                      {i > 0 && <small>or</small>}
                      <Chip socket={socket} />
                    </span>
                  ))}
                </span>
              ))}
              {reach.length > MOST && <small>and {reach.length - MOST} more</small>}
            </span>
          </li>
        );
      })}
      {some.length < all.length && (
        <li>
          <div className="toolbox-drawer-one">
            <button
              type="button"
              className="toolbox-drawer-skill more"
              onClick={() => setWhole(true)}
            >
              and {all.length - some.length} more
            </button>
          </div>
        </li>
      )}
      {shelf.set && shelf.skills.length > 0 && left.length > 0 && (
        <li>
          <div className="toolbox-drawer-one">
            <small>named by none of them</small>
          </div>
          <span className="toolbox-reach">
            {left.map((socket) => (
              <Chip key={socket.name} socket={socket} />
            ))}
          </span>
        </li>
      )}
    </ul>
  );
}

function Row({
  box,
  shelf,
  shown,
  kin,
  onShow,
}: {
  box: Known;
  shelf: Shelf;
  shown: Shown | null;
  /** The plug on this row that leads to the same place as one of the plugin looked at. */
  kin: string | null;
  onShow: (shown: Shown | null) => void;
}) {
  const { id, set, skills, sockets } = shelf;
  const here =
    shown?.of === "shelf"
      ? shown.id === id
      : shown?.of === "skill" && (shown.set ?? MINE) === (set?.id ?? id);
  const isOpen = here && skills.length > 0;
  // opened at the foot of the page it comes into view once it stands, and under it the connector its plug leads to
  const place = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!isOpen && !kin) return;
    const soon = setTimeout(
      () => place.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      kin ? 700 : 360,
    );
    return () => clearTimeout(soon);
  }, [isOpen, kin]);
  const of = (name: string): Shown => ({ of: "skill", set: set?.id ?? null, name });
  return (
    <li
      ref={place}
      className="toolbox-shelf"
      data-plugin={set ? "" : undefined}
      data-here={here || undefined}
      data-open={isOpen || undefined}
      data-kin={kin ?? undefined}
      data-many={sockets.length > 5 || undefined}
      data-dense={skills.length > 60 || undefined}
    >
      <button
        type="button"
        className="toolbox-shelf-name"
        aria-expanded={skills.length ? isOpen : undefined}
        aria-pressed={here}
        title={shelf.name}
        // pressed again, the whole is back
        onClick={() => onShow(here && shown?.of === "shelf" ? null : { of: "shelf", id })}
      >
        {set && <Sign of="box" size={16} />}
        <b className="toolbox-shelf-title">{shelf.name}</b>
        {set && set.runs > 0 && set.enabled && (
          <span className="toolbox-runs" title={`runs ${plural(set.runs, "program")} by itself`}>
            <Sign of="run" size={12} />
          </span>
        )}
      </button>
      <div className="toolbox-lane toolbox-lane-skills">
        {!isOpen &&
          skills.map((skill) => {
            const name = set ? skill.name : (skill as MySkill).folder;
            return (
              <button
                key={name}
                type="button"
                className="toolbox-key"
                // the same skills stand as lines once the row is open
                tabIndex={-1}
                title={name}
                aria-label={name}
                data-opened={skill.opened ? "" : undefined}
                data-off={isKnown(shelf, skill) ? undefined : ""}
                onClick={() => onShow(of(name))}
              />
            );
          })}
        {!isOpen && skills.length === 1 && (
          <button
            type="button"
            className="toolbox-only"
            data-wire={`skill:${id}`}
            onClick={() =>
              onShow(of(set ? (skills[0]?.name ?? "") : (skills[0] as MySkill).folder))
            }
          >
            {set ? skills[0]?.name : (skills[0] as MySkill).folder}
          </button>
        )}
        {isOpen && <small>{plural(skills.length, "skill")}</small>}
        {set && !skills.length && !sockets.length && <small>nothing in it</small>}
        {set && !set.enabled && <small className="toolbox-off">off</small>}
      </div>
      <div className="toolbox-lane toolbox-lane-plugs">
        {isOpen ? (
          <small>what {skills.length === 1 ? "it" : "each of them"} can reach</small>
        ) : (
          sockets.map((socket, i) => (
            <Chip
              key={socket.name}
              socket={socket}
              led={socket.name === kin}
              wire={
                i === 0 || !shelf.skills.length || set ? `plug:${id}:${socket.name}` : undefined
              }
            />
          ))
        )}
      </div>
      {isOpen && shown && <Drawer box={box} shelf={shelf} shown={shown} onShow={onShow} />}
    </li>
  );
}

/** What is drawn between the rows: from a skill that stands alone to what it calls first; from a plug to the connector that leads to the same place. */
function wiresOf(box: Known, shelves: Shelf[]): Wire[] {
  const alone = shelves.flatMap((s): Wire[] => {
    const [first] = s.sockets;
    return s.skills.length === 1 && first && !s.set
      ? [{ from: `skill:${s.id}`, to: `plug:${s.id}:${first.name}` }]
      : [];
  });
  const same = box.sets.flatMap((set) =>
    set.plugs.flatMap((p): Wire[] =>
      p.through
        ? [{ from: `plug:${set.id}:${p.name}`, to: `plug:${THERE}:${p.through}`, down: true }]
        : [],
    ),
  );
  return [...alone, ...same];
}

export function Shelves({
  box,
  shown,
  asking,
  onShow,
}: {
  box: Known;
  shown: Shown | null;
  asking: boolean;
  onShow: (shown: Shown | null) => void;
}) {
  const { showNote } = usePart();
  const shelves = shelvesOf(box);
  const places = [...new Set(shelves.map((s) => s.place))];
  const looked = shown && shown.of !== "new" ? shown : null;
  const setId = looked?.of === "skill" ? looked.set : looked?.of === "shelf" ? looked.id : null;
  const through =
    box.sets.find((s) => s.id === setId)?.plugs.find((p) => p.through)?.through ?? null;
  return (
    <div className="toolbox-shelves" data-asking={asking || undefined}>
      <section className="toolbox-rules" aria-label="Rules">
        <Head kind="rules" />
        {box.rules.map((f) => (
          <button
            key={f.path}
            type="button"
            className="toolbox-rule"
            title={f.inside && showNote ? `Opens in the ${showNote.where}` : f.path}
            disabled={!f.inside || !showNote}
            onClick={() => showNote?.open(f.path)}
          >
            <b className="toolbox-rule-name">
              {(f.path.split("/").pop() ?? f.path).replace(/\.md$/i, "")}
            </b>
            {f.words === null ? "—" : figure(f.words)}
          </button>
        ))}
      </section>
      <div className="toolbox-lanes" data-looked={looked ? "" : undefined}>
        <div className="toolbox-heads">
          <span />
          <Head kind="skills">{figure(linesFor(box, "claude"))} words</Head>
          <Head kind="plugs" />
        </div>
        {places.map((place) => (
          <section key={place} aria-label={place}>
            <div className="toolbox-where">
              <h3>{place}</h3>
              {place === "In my home" && (
                <Button onClick={() => onShow({ of: "new" })}>+ New skill</Button>
              )}
            </div>
            <ul>
              {shelves
                .filter((s) => s.place === place)
                .map((shelf) => (
                  <Row
                    key={shelf.id}
                    box={box}
                    shelf={shelf}
                    shown={looked}
                    kin={shelf.id === THERE ? through : null}
                    onShow={onShow}
                  />
                ))}
            </ul>
          </section>
        ))}
        {!looked && <Wires wires={wiresOf(box, shelves)} />}
      </div>
    </div>
  );
}
