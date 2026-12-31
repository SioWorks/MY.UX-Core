// A NEWER MY.UX: what is told of it. The versions and what each brings are read from CHANGES.md,
// which every version carries. Pure: the engine reads with it, the window shows it, the checks try it.

/** What one version brings, a line for each thing. */
export type Brought = { version: string; lines: string[] };

/** Why MY.UX cannot bring itself up to date here. */
export type Hindered =
  /** The workshop: what is released does not come into it. */
  | "workshop"
  /** Fetched without git: there is nothing to go on from. */
  | "no-copy"
  /** Files of it were changed by hand. */
  | "changed"
  /** It has commits of its own that the released one has not. */
  | "apart"
  /** Not started with `npm run dev`: nobody stands behind it to do it. */
  | "by-hand";

/** Why the newest version is not known. */
export type NotAsked = "offline" | "no-git";

/** The newest version there is, as GitHub told. */
export type Newest = {
  version: string;
  isNew: boolean;
  /** What came since the version that is here. */
  brings: Brought[];
  hindered: Hindered | null;
};

/** What became of an update, told once by the start after it. */
export type Told =
  { from: string } | { failed: "changed" | "apart" | "tools" | "broken" | "start"; wanted: string };

/** This MY.UX. */
export type Here = {
  version: string;
  workshop: boolean;
  told: Told | null;
  /** Asked for the first time since the start: what became of an update is told by itself then, and once. */
  first: boolean;
  /** After an update: what it brought. */
  brought: Brought[];
};

const numbers = (version: string) => version.split(/[.-]/).map((n) => Number.parseInt(n, 10) || 0);

/** Whether one version is newer than another: 0.10.0 than 0.9.2. */
export function isNewer(version: string, than: string): boolean {
  const [a, b] = [numbers(version), numbers(than)];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const by = (a[i] ?? 0) - (b[i] ?? 0);
    if (by) return by > 0;
  }
  return false;
}

/** CHANGES.md, read: a heading for each version, and its lines. */
export function changesIn(text: string): Brought[] {
  const all: Brought[] = [];
  for (const line of text.split(/\r?\n/)) {
    const version = /^##\s+(\d+(?:\.\d+)+)\s*$/.exec(line)?.[1];
    if (version) all.push({ version, lines: [] });
    const said = /^[-*]\s+(.+?)\s*$/.exec(line)?.[1];
    if (said) all.at(-1)?.lines.push(said);
  }
  return all.filter((one) => one.lines.length > 0);
}

/** What came after a version, up to another and with it, the newest first. */
export const broughtSince = (text: string, version: string, upTo: string): Brought[] =>
  changesIn(text)
    .filter((one) => isNewer(one.version, version) && !isNewer(one.version, upTo))
    .sort((a, b) => (isNewer(a.version, b.version) ? -1 : 1));

const FAILED = ["changed", "apart", "tools", "broken", "start"];

/** What the starter told, or nothing: it comes as text from outside. */
export function toldIn(text: string | undefined): Told | null {
  let told: unknown;
  try {
    told = JSON.parse(text || "null");
  } catch {
    return null;
  }
  if (!told || typeof told !== "object") return null;
  const { from, failed, wanted } = told as Record<string, unknown>;
  if (typeof from === "string") return { from };
  if (typeof failed === "string" && FAILED.includes(failed) && typeof wanted === "string")
    return { failed, wanted } as Told;
  return null;
}
