import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { SafeStorage } from "electron";
import { AIS, type AiId, aiOf, type KeyKept, type KeyTrouble, type Safe } from "../../shared/ai";
import { readKept } from "../disk/kept";
import { swapIn } from "../disk/swap";

// THE KEY SAFE. A key is locked by the system — macOS's keychain, Windows' own protection, the
// Linux desktop's keyring hold what opens it — and lies locked in the program's own place on this
// computer, never in the home. Where Linux has no keyring a key is refused, never kept under a
// weak lock. A key goes in, and comes out only here, in the engine: the window is told how it
// begins and ends, no more.

/** What the safe asks of the system. */
export type Locks = Pick<
  SafeStorage,
  | "isAsyncEncryptionAvailable"
  | "encryptStringAsync"
  | "decryptStringAsync"
  | "getSelectedStorageBackend"
>;

/** Why the safe did not take a key, or did not give it. */
export class NotKept extends Error {
  constructor(readonly why: "no-safe" | "locked") {
    super(why);
  }
}

type Locked = KeyKept & { locked: string };
type Kept = Partial<Record<AiId, Locked>>;

/** Where this computer locks a key. Asks nothing of the keychain: that may ask the person. */
export function safeOf(platform: NodeJS.Platform, locks: Locks): Safe {
  if (platform === "darwin") return "keychain";
  if (platform === "win32") return "windows";
  const keyring = locks.getSelectedStorageBackend();
  return keyring === "basic_text" || keyring === "unknown" ? null : "keyring";
}

/** The keys kept in this file, locked by these locks. */
export function keepKeys(file: string, locks: Locks, platform = process.platform) {
  async function read(): Promise<Kept> {
    const raw = await readKept(file);
    const kept: Kept = {};
    if (typeof raw !== "object" || raw === null) return kept;
    for (const { id } of AIS) {
      const one = (raw as Record<string, Partial<Locked> | undefined>)[id];
      if (typeof one?.locked !== "string" || typeof one.shown !== "string") continue;
      const trouble = one.trouble === "key" || one.trouble === "credit" ? one.trouble : null;
      kept[id] = { locked: one.locked, shown: one.shown, trouble };
    }
    return kept;
  }

  // one change after another, in the order they were asked
  let working: Promise<unknown> = Promise.resolve();
  function change(how: (kept: Kept) => boolean): Promise<void> {
    const run = working.then(async () => {
      const kept = await read();
      if (!how(kept)) return;
      await mkdir(path.dirname(file), { recursive: true });
      await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, `${JSON.stringify(kept, null, 2)}\n`);
    });
    working = run.catch(() => undefined);
    return run;
  }

  const lock = async (key: string) => (await locks.encryptStringAsync(key)).toString("base64");

  return {
    safe: () => safeOf(platform, locks),

    /** The keys there are, as they may be shown. */
    async shown(): Promise<Partial<Record<AiId, KeyKept>>> {
      const kept = await read();
      return Object.fromEntries(
        Object.entries(kept).map(([ai, { shown, trouble }]) => [ai, { shown, trouble }]),
      );
    },

    /** Whether a key could be kept: asked before it is sent anywhere. */
    async ready(): Promise<boolean> {
      return safeOf(platform, locks) !== null && (await locks.isAsyncEncryptionAvailable());
    },

    async put(ai: AiId, key: string, shown: string, trouble: KeyTrouble | null): Promise<void> {
      if (safeOf(platform, locks) === null) throw new NotKept("no-safe");
      const locked = await lock(key).catch(() => {
        throw new NotKept("no-safe");
      });
      await change((kept) => {
        kept[ai] = { locked, shown, trouble };
        return true;
      });
    },

    /** A key, opened; null when there is none. */
    async open(ai: AiId): Promise<string | null> {
      const one = (await read())[ai];
      if (!one) return null;
      const opened = await locks
        .decryptStringAsync(Buffer.from(one.locked, "base64"))
        .catch(() => null);
      if (!opened?.result) throw new NotKept("locked");
      if (opened.shouldReEncrypt) {
        // the system has a newer lock: the key goes under it, unless it was changed meanwhile
        const locked = await lock(opened.result).catch(() => null);
        if (locked)
          await change((kept) => {
            const now = kept[ai];
            if (now?.locked !== one.locked) return false;
            now.locked = locked;
            return true;
          });
      }
      return opened.result;
    },

    /** How the key did when it was last used. */
    async did(ai: AiId, trouble: KeyTrouble | null): Promise<void> {
      await change((kept) => {
        const one = kept[ai];
        if (!one || one.trouble === trouble) return false;
        one.trouble = trouble;
        return true;
      });
    },

    async remove(ai: AiId): Promise<void> {
      if (!aiOf(ai)) return;
      await change((kept) => {
        if (!kept[ai]) return false;
        delete kept[ai];
        return true;
      });
    },
  };
}

export type Keys = ReturnType<typeof keepKeys>;
