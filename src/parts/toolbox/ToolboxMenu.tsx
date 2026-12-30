import { Button, Entry, Heading, usePart } from "@myux/kit";
import {
  connectorsOf,
  isOn,
  newIn,
  placeOf,
  pluginsOf,
  plural,
  type Shown,
  useToolbox,
} from "./box";
import { Sign } from "./signs";

// THE TOOLBOX'S MENU, at its place in the bar: the person's own skills, each on or off, a new one,
// and the way to the connectors and the plugins.

const MOST = 5;

export function ToolboxMenu() {
  const { open } = usePart();
  const { box } = useToolbox();
  if (!box) return null;
  const go = (shown: Shown) => open(undefined, placeOf(shown));
  const connectors = connectorsOf(box).flatMap(({ its }) => its).length;
  const plugins = pluginsOf(box).length;
  const news = newIn(box);
  return (
    <>
      {box.wanted.length + news.length > 0 && <Heading>Waiting for me</Heading>}
      {news.map(({ id, name, held }) => (
        <Entry
          key={id}
          sign={<Sign of="again" />}
          tone="now"
          end="new"
          onClick={() => go({ of: "news", box: held?.box ?? "", kind: "skills" })}
        >
          {name}
        </Entry>
      ))}
      {box.wanted.slice(0, MOST).map(({ link, name }) => (
        <Entry
          key={link}
          sign={<Sign of="box" />}
          tone="now"
          onClick={() => go({ of: "waiting", link })}
        >
          {name}
        </Entry>
      ))}
      <Heading
        action={<Button onClick={() => go({ of: "add", kind: "skills" })}>+ Add a skill</Button>}
      >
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
        <Entry onClick={() => go({ of: "kind", kind: "skills" })}>
          and {box.mine.length - MOST} more
        </Entry>
      )}
      {connectors > 0 && (
        <Entry
          sign={<Sign of="connector" />}
          end={connectors}
          onClick={() => go({ of: "kind", kind: "connectors" })}
        >
          Connectors
        </Entry>
      )}
      {plugins > 0 && (
        <Entry
          sign={<Sign of="box" />}
          end={plugins}
          onClick={() => go({ of: "kind", kind: "plugins" })}
        >
          Plugins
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
