import { type Ability, daysAgo, type Run, type SkillSet, when } from "@myux/kit";
import type { ReactNode } from "react";
import {
  broughtBy,
  connectorsOf,
  figure,
  isFor,
  type Known,
  linesFor,
  onIn,
  plural,
  type Reach,
  readerOf,
  setOf,
  shelvesOf,
  textsIn,
  wordsOf,
} from "./box";

// SAID IN WORDS: how what is looked at hangs together, in a few sentences. Each says what was read on
// this computer; what nobody knows is not said.

const B = ({ children }: { children: ReactNode }) => <b>{children}</b>;

/** "a", "a and b", "a, b and c", each of them strong. */
function listed(names: readonly string[]): ReactNode {
  return names.map((name, i) => (
    <span key={name}>
      {i > 0 && (i === names.length - 1 ? " and " : ", ")}
      <b>{name}</b>
    </span>
  ));
}

/** How often its skills were opened, where Claude keeps count. */
function openedOf(set: SkillSet): ReactNode {
  const counts = set.skills.map((s) => s.opened);
  if (!counts.length || counts.includes(null)) return null;
  const used = counts.filter((n) => n).length;
  if (counts.length === 1)
    return used ? "It has been opened before." : "It hasn't been opened yet.";
  if (!used) return "None of its skills has ever been opened.";
  return used === 1
    ? "One of its skills has been opened."
    : `${used} of its skills have been opened.`;
}

/** Whether a plugin's connectors are set up, as far as is known. */
function setUpOf(set: SkillSet): ReactNode {
  const its = broughtBy(set);
  const missing = its.filter((c) => c.state === "missing").length;
  if (!missing) return null;
  if (its.length === 1) return "It isn't set up.";
  return missing === its.length
    ? "None of them is set up."
    : `${missing} of the ${its.length} aren't set up.`;
}

/** When the Claude app noted what is said here of the account. */
const noted = (box: Known) =>
  box.noted && <>The Claude app last noted this {when(box.noted, Date.now(), true)}.</>;

/** The day it was taken, "2027-03-24", as one says it. */
function dayOf(day: string): string {
  const [y = 0, m = 1, d = 1] = day.split("-").map(Number);
  const at = new Date(y, m - 1, d);
  return daysAgo(at.getTime(), Date.now()) === 0
    ? "today"
    : `on ${at.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}`;
}

export function pluginWords(box: Known, set: SkillSet): ReactNode[] {
  const { skills, connectors, commands, helpers, runs } = set;
  const brought = [
    skills.length && plural(skills.length, "skill"),
    commands.length && plural(commands.length, "command"),
    helpers.length && plural(helpers.length, "helper"),
    connectors.length && plural(connectors.length, "connector"),
  ].filter((x): x is string => Boolean(x));
  const { held } = set;
  const from = held?.from && (
    <>
      From <B>{held.from}</B> on GitHub, kept the way it was when you took it
      {held.at && ` ${dayOf(held.at)}`}.
    </>
  );
  if (!brought.length && !runs.length) return [from, "There's nothing in it."].filter(Boolean);
  const wanting = skills.filter((s) => s.wants.length).length;
  const isOne = connectors.length === 1;
  const said = setUpOf(set);
  const through = connectors.find((c) => c.through);
  const read = wordsOf(onIn(set)) + wordsOf(textsIn(set));
  return [
    from,
    <>
      {brought.length > 0 && (
        <>
          {held ? "You took" : "It brought"} {listed(brought)}.{" "}
        </>
      )}
      {runs.length > 0 && `It runs ${plural(runs.length, "program")} by itself.`}
    </>,
    wanting > 0 ? (
      <>
        <B>{wanting}</B> of the skills could use its {isOne ? "connector" : "connectors"}. {said}
      </>
    ) : (
      said && (
        <>
          {isOne ? "Its connector: " : "Its connectors: "}
          {said}
        </>
      )
    ),
    through && (
      <>
        Its connector {through.name} leads to the same place as <B>{through.through}</B> in your
        Claude account, and that one is set up.
      </>
    ),
    set.where === "account" && noted(box),
    set.enabled ? (
      skills.length + commands.length + helpers.length > 0 && (
        <>
          <B>{figure(read)}</B> words at every start. {openedOf(set)}
        </>
      )
    ) : (
      <>It's off, so no AI reads any of it.</>
    ),
  ].filter(Boolean);
}

export function connectorWords(
  box: Known,
  { from, name, state }: Reach,
  can: readonly Ability[],
): ReactNode[] {
  const set = setOf(box, from);
  const own = box.connectors.find((c) => c.where === from && c.name === name);
  const through = set?.connectors.find((c) => c.name === name)?.through;
  const [looks, changes] = [true, false].map((l) => can.filter((a) => a.looks === l).length);
  return [
    set ? (
      <>
        It came with <B>{set.name}</B>.
      </>
    ) : from === "account" ? (
      "In your Claude account, with your sign-in there."
    ) : (
      `Set up for Claude on this computer. It ${own?.net ? "goes online" : "leads to a program here"}.`
    ),
    state === "missing" && (set ? "It isn't set up." : "A sign-in is still missing."),
    through && (
      <>
        It leads to the same place as <B>{through}</B> in your Claude account, and that one is set
        up.
      </>
    ),
    can.length > 0 && (
      <>
        It can do <B>{plural(can.length, "thing")}</B>
        {looks || changes ? (
          <>
            . <B>{figure(looks ?? 0)}</B> only {looks === 1 ? "reads" : "read"},{" "}
            <B>{figure(changes ?? 0)}</B> {changes === 1 ? "changes" : "change"} something.
          </>
        ) : (
          "."
        )}
      </>
    ),
  ].filter(Boolean);
}

/** The moments a plugin has something run at, as Claude names them. */
const MOMENTS: Record<string, string> = {
  SessionStart: "When a session starts",
  SessionEnd: "When a session ends",
  UserPromptSubmit: "When you send a prompt",
  PreToolUse: "Before the AI uses something",
  PostToolUse: "After the AI used something",
  PostToolUseFailure: "When something the AI used failed",
  PermissionRequest: "When you are asked for permission",
  Notification: "When the AI tells you something",
  Stop: "When the AI has answered",
  SubagentStart: "When a helper starts",
  SubagentStop: "When a helper is done",
  PreCompact: "Before a long session is shortened",
  Monitor: "During the whole session",
};
function momentOf({ event, only }: Run): string {
  const said = MOMENTS[event] ?? event;
  if (!event.includes("ToolUse") || !only || only === "*") return said;
  if (only === "Skill")
    return event === "PreToolUse" ? "Before a skill is opened" : "After a skill was opened";
  return `${said}: ${only.replaceAll("|", ", ")}`;
}

/** What is run, moment by moment; the same one run more than once stands there once. */
export function runsWords(runs: readonly Run[]) {
  const moments = new Map<
    string,
    Map<string, { calls: string; file: string | null; times: number }>
  >();
  for (const run of runs) {
    const at = momentOf(run);
    const its = moments.get(at) ?? new Map();
    const key = run.file ?? run.calls;
    its.set(key, { calls: key, file: run.file, times: (its.get(key)?.times ?? 0) + 1 });
    moments.set(at, its);
  }
  return [...moments].map(([when, its]) => ({ when, its: [...its.values()] }));
}

/** The whole, before a word was said. */
export function startOf(box: Known) {
  const rules = box.rules.reduce((n, f) => n + (f.words ?? 0), 0);
  const ai = readerOf(box);
  const lines = linesFor(box, ai);
  const texts = box.sets
    .filter((s) => isFor(s, "claude"))
    .reduce((n, set) => n + wordsOf(textsIn(set)), 0);
  const skills = shelvesOf(box).flatMap((s) => s.skills);
  const counted = skills.length > 0 && skills.every((s) => s.opened !== null);
  const connectors = connectorsOf(box).flatMap(({ its }) => its);
  const opened = skills.filter((s) => s.opened).length;
  const ready = connectors.filter((s) => s.state === "ready").length;
  const others = box.mine.filter((s) => s.on.others === "on").length;
  return {
    rules,
    lines,
    texts,
    skills,
    connectors,
    said: [
      <>
        <B>{figure(rules)}</B> of your own rules
        {lines > 0 && (
          <>
            , <B>{figure(lines)}</B> that say when to use a skill
          </>
        )}
        {texts > 0 && (
          <>
            , <B>{figure(texts)}</B> that say what your plugins' commands and helpers do
          </>
        )}
        .
      </>,
      counted && (
        <>
          Of <B>{plural(skills.length, "skill")}</B> <B>{opened || "none"}</B>{" "}
          {opened > 1 ? "were" : "was"} ever opened.
        </>
      ),
      connectors.length > 0 && (
        <>
          Of <B>{plural(connectors.length, "connector")}</B> <B>{ready || "none"}</B>{" "}
          {ready > 1 ? "are" : "is"} set up.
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
