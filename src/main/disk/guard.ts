import { createHash } from "node:crypto";
import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import type { Refusal } from "../../shared/bridge";

// THE GUARDS. Everything the window asks about a file passes through here
// before anything is read or written. The window is never trusted.

/** The most a note may weigh. Anything larger is not a note. */
export const NOTE_LIMIT = 5 * 1024 * 1024;

/** The longest path inside the home, so a home on Windows stays under its 260-character limit. */
export const PATH_LIMIT = 200;

/** A request refused for a reason the window is told. */
export class Refused extends Error {
  constructor(readonly reason: Refusal) {
    super(reason);
  }
}

const FORBIDDEN = /[<>:"/\\|?*]/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function hasControl(name: string): boolean {
  for (let i = 0; i < name.length; i++) if (name.charCodeAt(i) < 32) return true;
  return false;
}

/** A name every system can hold: macOS, Linux and Windows. Hidden names are refused too. */
export function isSafeName(name: string): boolean {
  if (name.length === 0 || name.length > 255) return false;
  if (name.startsWith(".")) return false;
  if (FORBIDDEN.test(name) || hasControl(name)) return false;
  if (name.endsWith(".") || name.endsWith(" ")) return false;
  const stem = name.split(".")[0] ?? "";
  return !RESERVED.test(stem.trim());
}

/** Splits a home-relative path into its names, or refuses it. Only "/" separates. */
export function namesOf(relative: string): string[] {
  if (relative.length === 0) throw new Refused("outside");
  if (relative.length > PATH_LIMIT) throw new Refused("too-long");
  const names = relative.split("/");
  for (const name of names) {
    if (name === "" || name === "." || name === "..") throw new Refused("outside");
    if (!isSafeName(name)) throw new Refused("name");
  }
  return names;
}

function isInside(root: string, full: string): boolean {
  const rel = path.relative(root, full);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * The full path of a home-relative path, checked to be inside the home — also
 * once every shortcut (symlink) on the way is followed. For a path that does
 * not exist yet, its folder is checked instead.
 */
export async function within(home: string, relative: string): Promise<string> {
  const full = path.join(home, ...namesOf(relative));
  if (!isInside(home, full)) throw new Refused("outside");
  const realHome = await realpath(home);
  let real: string;
  try {
    real = await realpath(full);
  } catch {
    try {
      real = path.join(await realpath(path.dirname(full)), path.basename(full));
    } catch {
      throw new Refused("missing");
    }
  }
  if (!isInside(realHome, real)) throw new Refused("outside");
  return full;
}

/** Whether something stands at a full path; a shortcut counts for itself, wherever it leads. */
export const isThere = (full: string): Promise<boolean> =>
  lstat(full).then(
    () => true,
    () => false,
  );

/** The text of a note's bytes, or a refusal: UTF-8 only, no zero byte, not too large. */
export function textOf(bytes: Uint8Array): string {
  if (bytes.byteLength > NOTE_LIMIT) throw new Refused("too-large");
  if (bytes.includes(0)) throw new Refused("not-text");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Refused("not-text");
  }
}

/** The fingerprint of a note's bytes. A save names it; times are not trusted, since git and copying change them. */
export function versionOf(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Whether a new name would differ from a neighbour only in capitals or in how its letters are composed. */
export function clashes(name: string, neighbours: readonly string[]): boolean {
  const key = (n: string) => n.normalize("NFC").toLowerCase();
  return neighbours.some((other) => other !== name && key(other) === key(name));
}
