import { Button, Entry, Heading, usePart } from "@myux/kit";
import { HERE, isOn, MINE, placeOf, plural, type Shown, useToolbox } from "./box";
import { Sign } from "./signs";

// THE TOOLBOX'S MENU, at its place in the bar: the person's own skills, each on or off, and a new one.

const MOST = 5;

export function ToolboxMenu() {
  const { open } = usePart();
  const { box } = useToolbox();
  if (!box) return null;
  const go = (shown: Shown) => open(undefined, placeOf(shown));
  const brought = box.sets.filter((s) => s.enabled).reduce((n, s) => n + s.skills.length, 0);
  return (
    <>
      <Heading action={<Button onClick={() => go({ of: "new" })}>+ New skill</Button>}>
        My skills
      </Heading>
      {box.mine.slice(0, MOST).map((s) => (
        <Entry
          key={s.folder}
          sign={<Sign of="skill" />}
          tone={isOn(s) ? "good" : undefined}
          end={isOn(s) ? "on" : "off"}
          onClick={() => go({ of: "skill", set: null, name: s.folder })}
        >
          {s.folder}
        </Entry>
      ))}
      {box.mine.length > MOST && (
        <Entry onClick={() => go({ of: "shelf", id: MINE })}>
          and {box.mine.length - MOST} more
        </Entry>
      )}
      {box.plugs.length > 0 && (
        <Entry
          sign={<Sign of="plug" />}
          end={box.plugs.length}
          onClick={() => go({ of: "shelf", id: box.plugs[0]?.where ?? HERE })}
        >
          Plugs
        </Entry>
      )}
      {brought > 0 && (
        <Entry sign={<Sign of="box" />} end={plural(brought, "skill")} onClick={() => open()}>
          Brought along
        </Entry>
      )}
    </>
  );
}

/** How it stands, in a few words. */
export function ToolboxNow() {
  const { box } = useToolbox();
  if (!box?.mine.length) return null;
  return `${box.mine.filter(isOn).length} of ${plural(box.mine.length, "skill")} on`;
}
