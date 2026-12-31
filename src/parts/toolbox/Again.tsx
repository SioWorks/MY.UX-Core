import { GITHUB_REFUSED, usePart, when } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { type Known, useToolbox } from "./box";
import { Sign } from "./signs";
import { useWaits } from "./waits";

// LOOKED AT AGAIN: a plugin taken out in Claude, a connector set up or gone — it shows by itself
// once Claude noted it, and what changed is said for a while. The button looks at once, and says how old
// Claude's note is when there is nothing new in it. It asks GitHub too, whether what is held is still the newest.

/** How long what changed is said. */
const SAID_MS = 9000;

const listed = (names: readonly string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

type Seen = Pick<Known, "sets" | "connectors"> & Partial<Pick<Known, "mine">>;
/** What came and went between two looks, in a few words; null when nothing did. */
export function newsOf(before: Seen, after: Seen): string | null {
  const named = ({ sets, connectors }: Seen) =>
    new Map<string, string>([
      ...sets.flatMap((s): [string, string][] =>
        s.loose ? s.skills.map((k) => [`loose:${k.at}`, k.name]) : [[`set:${s.id}`, s.name]],
      ),
      ...connectors.map((c) => [`connector:${c.where}:${c.name}`, c.name] as const),
    ]);
  const [was, now] = [named(before), named(after)];
  const only = (these: Map<string, string>, others: Map<string, string>) => [
    ...new Set([...these].filter(([key]) => !others.has(key)).map(([, name]) => name)),
  ];
  // one that lay loose and is the person's own by now is not gone
  const own = new Set(after.mine?.map((s) => s.name));
  const [gone, come] = [only(was, now).filter((name) => !own.has(name)), only(now, was)];
  // one of this computer is switched right here: that needs no telling
  const turned = after.sets.filter((s) => {
    const then = before.sets.find((o) => o.id === s.id);
    return s.where === "account" && then && then.enabled !== s.enabled;
  });
  const said = [
    gone.length && `${listed(gone)} ${gone.length === 1 ? "is" : "are"} gone.`,
    come.length && `New: ${listed(come)}.`,
    ...turned.map((s) => `${s.name} is ${s.enabled ? "on" : "off"}.`),
  ].filter(Boolean);
  return said.join(" ") || null;
}

/** What changed since the last look, said for a while; and the way to look again now. */
export function useAgain() {
  const { box, anew } = useToolbox();
  const { skills } = usePart();
  const { again: countAgain } = useWaits();
  const last = useRef(box);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const before = last.current;
    last.current = box;
    const news = before && box && before !== box ? newsOf(before, box) : null;
    if (news) setSaid(news);
  }, [box]);
  useEffect(() => {
    if (!said) return;
    const over = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(over);
  }, [said]);
  const look = async () => {
    setBusy(true);
    // what GitHub says of what is held is in the look that comes after it
    const asked = box?.sets.some((s) => s.held?.from) ? await skills?.news(true) : null;
    const now = await anew().catch(() => null);
    countAgain();
    setBusy(false);
    if (!now || !box) return;
    const noted = now.noted
      ? ` The Claude app last noted its plugins ${when(now.noted, Date.now(), true)}.`
      : "";
    const newer = now.sets.filter((s) => s.held?.news).map((s) => s.name);
    const onGitHub = newer.length ? `There's something new on GitHub in ${listed(newer)}.` : null;
    const no = asked && !asked.ok ? GITHUB_REFUSED[asked.reason] : null;
    const said = [newsOf(box, now), onGitHub, no].filter(Boolean).join(" ");
    setSaid(said || `Nothing new.${noted}`);
  };
  return { said: busy ? null : said, busy, look };
}

export function AgainButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      className="toolbox-again"
      data-busy={busy || undefined}
      disabled={busy}
      aria-label="Refresh"
      title="Looks right away for changes outside MY.UX: plugins, connectors and what's new on GitHub"
      onClick={onPress}
    >
      <Sign of="again" size={18} />
      <span>Refresh</span>
    </button>
  );
}
