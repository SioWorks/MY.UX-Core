import type { PartCard, PartDefinition } from "@myux/kit";
import { PLUG } from "@myux/kit";

// THE PLUG, the core's side: each part's card read and checked. A part whose
// card is not whole, or names another plug, is listed — and not loaded.

/** A part as the parts list hands it over: its package.json and what it gives. */
export type Listed = { pkg: unknown; definition: PartDefinition };

export type Part =
  | { fits: true; card: PartCard; definition: PartDefinition }
  | { fits: false; name: string; why: string };

const NEEDS = new Set(["notes", "ai", "github", "skills"]);
const RUNS = new Set(["desktop", "web"]);

function cardOf(pkg: unknown): PartCard | string {
  if (!pkg || typeof pkg !== "object") return "no package.json";
  const { version, description, myux } = pkg as Record<string, unknown>;
  if (typeof version !== "string") return "no version";
  if (!myux || typeof myux !== "object") return "no card (the myux section of package.json)";
  const c = myux as Record<string, unknown>;
  if (typeof c.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(c.id))
    return "no id, or one not in a-z, 0-9 and -";
  if (typeof c.name !== "string" || c.name.length === 0) return "no name";
  if (c.plug !== PLUG) return `it fits plug ${String(c.plug)}; this MY.UX offers plug ${PLUG}`;
  const needs = Array.isArray(c.needs) ? c.needs : [];
  const runs = Array.isArray(c.runs) ? c.runs : [];
  if (!needs.every((n) => NEEDS.has(n))) return "it needs something this MY.UX doesn't offer";
  if (!runs.every((r) => RUNS.has(r))) return "it's made to run somewhere this MY.UX doesn't know";
  const what = typeof description === "string" ? description : "";
  return { id: c.id, name: c.name, version, what, plug: PLUG, needs, runs } as PartCard;
}

export function partsOf(listed: readonly Listed[]): Part[] {
  const seen = new Set<string>();
  return listed.map(({ pkg, definition }) => {
    const card = cardOf(pkg);
    const name =
      typeof card === "string"
        ? String((pkg as { myux?: { name?: unknown } })?.myux?.name ?? "A part")
        : card.name;
    if (typeof card === "string") return { fits: false, name, why: card };
    if (seen.has(card.id))
      return { fits: false, name, why: `a second part with the id ${card.id}` };
    seen.add(card.id);
    return { fits: true, card, definition };
  });
}
