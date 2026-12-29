import { when } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { type Known, useToolbox } from "./box";
import { Sign } from "./signs";

// LOOKED AT AGAIN: a plugin taken out in Claude, a plug set up, a connector gone — it shows by itself
// once Claude noted it, and what changed is said for a while. The button looks at once, and says how old
// Claude's note is when there is nothing new in it.

/** How long what changed is said. */
const SAID_MS = 9000;

const listed = (names: readonly string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

type Seen = Pick<Known, "sets" | "plugs">;
/** What came and went between two looks, in a few words; null when nothing did. */
export function newsOf(before: Seen, after: Seen): string | null {
  const named = ({ sets, plugs }: Seen) =>
    new Map([
      ...sets.map((s) => [`set:${s.id}`, s.name] as const),
      ...plugs.map((p) => [`plug:${p.where}:${p.name}`, p.name] as const),
    ]);
  const [was, now] = [named(before), named(after)];
  const only = (these: Map<string, string>, others: Map<string, string>) => [
    ...new Set([...these].filter(([key]) => !others.has(key)).map(([, name]) => name)),
  ];
  const [gone, come] = [only(was, now), only(now, was)];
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
    const now = await anew().catch(() => null);
    setBusy(false);
    if (!now || !box) return;
    const noted = now.noted
      ? ` The Claude app noted its plugins ${when(now.noted, Date.now(), true)}.`
      : "";
    setSaid(newsOf(box, now) ?? `Nothing new.${noted}`);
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
      title="Looks again at what lies outside: plugins, plugs, connectors"
      onClick={onPress}
    >
      <Sign of="again" size={18} />
      <span>Refresh</span>
    </button>
  );
}
