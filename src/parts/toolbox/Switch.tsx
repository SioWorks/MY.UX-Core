import {
  type MySkill,
  REFUSED,
  SKILL_AIS,
  type SkillAi,
  type SkillSet,
  type Toolbox,
  usePart,
} from "@myux/kit";
import { useState } from "react";
import { onIn, useToolbox } from "./box";

// A SWITCH: a skill of the person's own, on or off for an AI; a plugin of this computer, on or off for
// Claude. What it writes stands at it: a shortcut in the AI's own folder, or what Claude's program does.

const aiOf = (id: SkillAi) => SKILL_AIS.find((a) => a.id === id);

/** The AIs a switch is offered for: those on this computer. */
export const aisOf = (box: Toolbox) => SKILL_AIS.filter(({ id }) => box.here.includes(id));

export function Toggle({
  on,
  name,
  title,
  words,
  onPress,
}: {
  on: boolean;
  name: string;
  title?: string;
  words?: string;
  onPress: () => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  return (
    <span className="toolbox-switched">
      {no && <small role="status">{no}</small>}
      <button
        type="button"
        role="switch"
        className="toolbox-switch"
        aria-checked={on}
        aria-label={name}
        title={title}
        // not `disabled`: that would take the keyboard's place away at every press
        aria-disabled={busy || undefined}
        onClick={async (e) => {
          e.stopPropagation();
          if (busy) return;
          setBusy(true);
          setNo(await onPress());
          setBusy(false);
        }}
      >
        <i className="toolbox-track" aria-hidden="true" />
        {words && <span>{words}</span>}
      </button>
    </span>
  );
}

/** For each AI that is here; `words`: with whom it is on said beside it. */
export function SkillSwitch({
  skill,
  box,
  words = false,
}: {
  skill: MySkill;
  box: Toolbox;
  words?: boolean;
}) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const ais = aisOf(box);
  return ais.map(({ id, name, place }) => {
    const now = skill.on[id];
    const where = `~/${place}/${skill.folder}`;
    if (now === "taken")
      return (
        <small key={id} className="toolbox-taken" title={where}>
          {name} already has another {skill.folder}
        </small>
      );
    // one that is broken can still be switched off
    if (skill.fault && now === "off") return null;
    return (
      <Toggle
        key={id}
        on={now === "on"}
        name={`${skill.folder}, on for ${name}`}
        title={now === "on" ? `Removes the shortcut ${where}` : `Puts a shortcut at ${where}`}
        words={
          words
            ? now === "on"
              ? `On for ${name}`
              : ais.length > 1
                ? `Off for ${name}`
                : "Off"
            : undefined
        }
        onPress={async () => {
          const r = await skills?.switch(skill.folder, id, now !== "on");
          again();
          return r && !r.ok ? REFUSED[r.reason] : null;
        }}
      />
    );
  });
}

/** A plugin of this computer is switched by Claude's own program; one of the account in Claude alone. */
export function SetSwitch({ set, box, words }: { set: SkillSet; box: Toolbox; words?: boolean }) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const { held } = set;
  if (held)
    return aisOf(box).map(({ id, name, place }) => {
      // they are given its skills one by one: with none in use there is nothing to switch
      if (id !== "claude" && !onIn(set).length) return null;
      const where = `~/${place}/${id === "claude" ? held.box : "…"}`;
      if (held.on[id] === "taken")
        return (
          <small key={id} className="toolbox-taken" title={where}>
            Something else with that name is already there for {name}
          </small>
        );
      const isOn = held.on[id] === "on";
      return (
        <Toggle
          key={id}
          on={isOn}
          name={`${set.name}, on for ${name}`}
          title={isOn ? `Removes the shortcut ${where}` : `Puts a shortcut at ${where}`}
          words={words ? (isOn ? `On for ${name}` : `Off for ${name}`) : undefined}
          onPress={async () => {
            const r = await skills?.box(held.box, id, !isOn);
            again();
            return r && !r.ok ? REFUSED[r.reason] : null;
          }}
        />
      );
    });
  if (set.where === "account") return null;
  if (!box.program) return null;
  return (
    <Toggle
      on={set.enabled}
      name={`${set.name}, on for Claude`}
      words={words ? (set.enabled ? "On for Claude" : "Off") : undefined}
      onPress={async () => {
        const r = await skills?.plugin(set.id, !set.enabled);
        again();
        return r && !r.ok ? "Claude's program didn't do it." : null;
      }}
    />
  );
}

/** One part of what was taken from GitHub, on or off within its folder. */
export function PartSwitch({
  set,
  part,
  name,
  on,
  words,
}: {
  set: SkillSet;
  part: string;
  name: string;
  on: boolean;
  words?: boolean;
}) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const { held } = set;
  if (!held) return null;
  return (
    <Toggle
      on={on}
      name={`${name}, on in ${set.name}`}
      title={
        on ? `Moves it into borrowed/${held.box}/off` : `Moves it out of borrowed/${held.box}/off`
      }
      words={words ? (on ? "On" : "Off") : undefined}
      onPress={async () => {
        const r = await skills?.part(held.box, part, !on);
        again();
        return r && !r.ok ? REFUSED[r.reason] : null;
      }}
    />
  );
}

/** Where a shortcut lies, for the AIs a skill is on for. */
export const shortcutsOf = (skill: MySkill) =>
  (Object.keys(skill.on) as SkillAi[])
    .filter((id) => skill.on[id] === "on")
    .map((id) => `~/${aiOf(id)?.place}/${skill.folder}`);
