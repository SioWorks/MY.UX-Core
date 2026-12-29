import { when } from "@myux/kit";
import type { ReactNode } from "react";
import {
  figure,
  isOn,
  type Known,
  linesFor,
  MINE,
  plural,
  type Shelf,
  shelvesOf,
  THERE,
  wordsOf,
} from "./box";

// SAID IN WORDS: how what is looked at hangs together, in a few sentences. Each says what was read on
// this computer; what nobody knows is not said.

const B = ({ children }: { children: ReactNode }) => <b>{children}</b>;

/** "a", "a and b", "a, b and c", each of them strong. */
function listed(names: readonly string[], and = "and"): ReactNode {
  return names.map((name, i) => (
    <span key={name}>
      {i > 0 && (i === names.length - 1 ? ` ${and} ` : ", ")}
      <b>{name}</b>
    </span>
  ));
}

/** How often its skills were opened, where Claude keeps count. */
function openedOf(shelf: Shelf): ReactNode {
  const counts = shelf.skills.map((s) => s.opened);
  if (!counts.length || counts.includes(null)) return null;
  const used = counts.filter((n) => n).length;
  if (shelf.skills.length === 1) return used ? "It was opened before." : "It was not opened yet.";
  if (!used) return "None of its skills was ever opened.";
  return used === 1
    ? "One of its skills was ever opened."
    : `${used} of its skills were ever opened.`;
}

/** Whether a plugin's plugs are set up, as far as is known. */
function setUpOf({ sockets }: Shelf): ReactNode {
  const missing = sockets.filter((s) => s.state === "missing").length;
  if (!missing) return null;
  if (sockets.length === 1) return "It is not set up.";
  return missing === sockets.length
    ? "None of them is set up."
    : `${missing} of the ${sockets.length} are not set up.`;
}

function ofPlugin(box: Known, shelf: Shelf): ReactNode[] {
  const { set, skills, sockets } = shelf;
  if (!set) return [];
  if (!skills.length && !sockets.length) return ["There is nothing in it."];
  const wanting = skills.filter((s) => s.wants.length).length;
  const plug = sockets.length === 1 ? "its plug" : "its plugs";
  const through = set.plugs.find((p) => p.through);
  return [
    <>
      It brought{" "}
      {listed(
        [
          skills.length && plural(skills.length, "skill"),
          sockets.length && plural(sockets.length, "plug"),
        ].filter((x): x is string => Boolean(x)),
      )}
      .{set.runs > 0 && ` It runs ${plural(set.runs, "program")} by itself.`}
    </>,
    wanting > 0 ? (
      <>
        <B>{wanting}</B> of the skills could use {plug}. {setUpOf(shelf)}
      </>
    ) : (
      setUpOf(shelf) && (
        <>
          {sockets.length === 1 ? "Its plug: " : "Its plugs: "}
          {setUpOf(shelf)}
        </>
      )
    ),
    through && (
      <>
        Its plug {through.name} leads to the same place as your connector <B>{through.through}</B>,
        and that one is set up.
      </>
    ),
    set.where === "account" && set.kind === "plugin" && box.noted && (
      <>As the Claude app noted it {when(box.noted, Date.now(), true)}.</>
    ),
    set.enabled ? (
      skills.length > 0 && (
        <>
          <B>{figure(wordsOf(skills))}</B> words at every start. {openedOf(shelf)}
        </>
      )
    ) : (
      <>It is off: an AI reads nothing of it.</>
    ),
  ];
}

function ofMine(box: Known, shelf: Shelf): ReactNode[] {
  const on = box.mine.filter(isOn);
  const programs = shelf.sockets.map((s) => s.name);
  if (!box.mine.length) return [];
  return [
    <>
      <B>{plural(box.mine.length, "skill")}</B> of your own,{" "}
      {on.length === box.mine.length ? "switched on" : `${on.length || "none"} of them switched on`}
      .
    </>,
    programs.length > 0 && (
      <>
        {box.mine.length === 1 ? "It calls " : "They call "}
        {listed(programs)}, {programs.length === 1 ? "a program" : "programs"} of this computer,
        without a plug.
      </>
    ),
    on.length > 0 && (
      <>
        <B>{figure(wordsOf(on))}</B> words at every start. {openedOf(shelf)}
      </>
    ),
  ];
}

function ofPlugs(box: Known, shelf: Shelf): ReactNode[] {
  const its = box.plugs.filter((p) => p.where === shelf.id);
  const net = its.filter((p) => p.net).length;
  const missing = its.filter((p) => p.setUp === false).map((p) => p.name);
  return [
    shelf.id === THERE ? (
      <>
        <B>{plural(its.length, "connector")}</B> of your Claude account: plugs that Claude keeps for
        you, with your sign-in there.
      </>
    ) : (
      <>
        <B>{plural(its.length, "plug")}</B> set up for Claude on this computer
        {net > 0 && net < its.length
          ? `: ${net} onto the net, ${its.length - net} to a program here.`
          : net
            ? ", onto the net."
            : ", to a program here."}
      </>
    ),
    missing.length > 0 && <>{listed(missing)}: a sign-in is still missing.</>,
  ];
}

export function shelfWords(box: Known, shelf: Shelf): ReactNode[] {
  const said = shelf.set
    ? ofPlugin(box, shelf)
    : shelf.id === MINE
      ? ofMine(box, shelf)
      : ofPlugs(box, shelf);
  return said.filter(Boolean);
}

/** The whole, before a word was said. */
export function startOf(box: Known) {
  const rules = box.rules.reduce((n, f) => n + (f.words ?? 0), 0);
  const lines = linesFor(box, "claude");
  const shelves = shelvesOf(box);
  const skills = shelves.flatMap((s) => s.skills);
  const counted = skills.length > 0 && skills.every((s) => s.opened !== null);
  const plugs = shelves.flatMap((s) => s.sockets).filter((s) => s.state !== "program");
  const opened = skills.filter((s) => s.opened).length;
  const ready = plugs.filter((s) => s.state === "ready").length;
  const others = box.mine.filter((s) => s.on.others === "on").length;
  return {
    rules,
    lines,
    skills,
    plugs,
    said: [
      <>
        <B>{figure(rules)}</B> of your own rules
        {lines > 0 && (
          <>
            , <B>{figure(lines)}</B> that say when a skill is for
          </>
        )}
        .
      </>,
      counted && (
        <>
          Of <B>{skills.length}</B> skills <B>{opened || "none"}</B> {opened === 1 ? "was" : "were"}{" "}
          ever opened.
        </>
      ),
      plugs.length > 0 && (
        <>
          Of <B>{plugs.length}</B> plugs <B>{ready || "none"}</B> {ready === 1 ? "is" : "are"} set
          up.
        </>
      ),
      box.here.includes("others") && (
        <>
          Codex and Gemini know <B>{others || "none"}</B> of your own skills.
        </>
      ),
    ].filter(Boolean),
  };
}
