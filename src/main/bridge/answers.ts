import { BrowserWindow, type IpcMainInvokeEvent, ipcMain, shell } from "electron";
import type { Result } from "../../shared/bridge";
import type { GitHubResult } from "../../shared/github";
import { Refused } from "../disk/guard";
import { onceFree } from "../disk/swap";
import { NotFetched } from "../github/fetching";
import { readyHome } from "../home/home";

// HOW A REQUEST IS ANSWERED, the same for all of them: it is known who asks before anything is looked
// at; what it hands over is checked where it is used; and a no comes back as a reason, never as an
// error the window cannot read.

/** Only the main page of one of our own windows may ask. */
function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || event.senderFrame !== event.sender.mainFrame) {
    throw new Error("a request from outside MY.UX's own window");
  }
  return win;
}

export function isText(value: unknown): value is string {
  return typeof value === "string";
}

type Handed = unknown[];

/** Answers a request of the window's, with what it handed over: anything, until it is looked at. */
export const answer = (channel: string, work: (...handed: Handed) => unknown): void =>
  ipcMain.handle(channel, (event, ...handed: Handed) => {
    windowOf(event);
    return work(...handed);
  });

/** The same, for one that opens a window of the computer's own over the one that asks. */
export const answerIn = (
  channel: string,
  work: (win: BrowserWindow, ...handed: Handed) => unknown,
): void => ipcMain.handle(channel, (event, ...handed: Handed) => work(windowOf(event), ...handed));

/** Tells every window something, unasked. */
export function tellWindows(channel: string, told: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(channel, told);
}

/** A request about notes: needs a ready home, and turns a guard's refusal into a reason. */
export async function withHome<T>(work: (home: string) => Promise<T>): Promise<Result<T>> {
  const home = await readyHome();
  if (!home) return { ok: false, reason: "no-home" };
  try {
    return { ok: true, value: await work(home) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason };
    // the computer's own no — a file in use, a full disk, no right to it — is said, not thrown
    if (typeof (error as NodeJS.ErrnoException)?.code === "string") {
      console.error(error);
      return { ok: false, reason: "computer" };
    }
    throw error;
  }
}

/** A request about repositories: refused with a reason of their own, or one of the guards'. */
export async function withGitHub<T>(work: (home: string) => Promise<T>): Promise<GitHubResult<T>> {
  let reason: NotFetched["reason"] | null = null;
  const done = await withHome((home) =>
    work(home).catch((error) => {
      if (!(error instanceof NotFetched)) throw error;
      reason = error.reason;
      return null;
    }),
  );
  if (reason) return { ok: false, reason };
  return done as GitHubResult<T>;
}

/** Into the system's bin. Windows refuses a folder while a program looks into it, as git does into a repository, and gives no code for it: any no is tried again there for a moment. */
export const intoBin = (full: string): Promise<void> =>
  onceFree(() => shell.trashItem(full), { isHeld: () => true });

/** The same for a note; it may still refuse: a file in use, no bin on that disk. */
export const toBin = (full: string): Promise<void> =>
  intoBin(full).catch((error) => {
    console.error(error);
    throw new Refused("bin");
  });

/** Beside the thing asked for: what fails here is no refusal of that. */
export const aside = (error: unknown): void => console.error(error);
