import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { app, type BrowserWindow } from "electron";

// STARTED AGAIN BY THE TOOLS, only while MY.UX is worked on: `npm run dev` ends the program and
// starts it anew at every change to the engine's code, whatever the person is doing just then. Its
// window comes back as it stood: as large, in its place, in front if it was in front — and behind
// everything, waking nobody, if it was not. The tools' own number tells such a start from the
// person's: it is the same as when the last one ended.

type Stood = { tools: number; front: boolean; bounds: Electron.Rectangle };

const file = () => path.join(app.getPath("userData"), "again.json");

/** How the window stood when these same tools ended the last start; null at a start by the person. */
function stoodThen(): Stood | null {
  try {
    const stood = JSON.parse(readFileSync(file(), "utf8")) as Stood;
    rmSync(file());
    return stood.tools === process.ppid ? stood : null;
  } catch {
    return null;
  }
}

/** Shows the window as it stood, and keeps how it stands when this start ends. */
export function comesBack(win: BrowserWindow): void {
  const stood = stoodThen();
  if (stood) win.setBounds(stood.bounds);
  if (!stood || stood.front) win.show();
  else {
    win.showInactive();
    // on a Mac this puts it behind the others again
    win.blur();
  }
  app.on("before-quit", () => {
    if (win.isDestroyed()) return;
    const now: Stood = { tools: process.ppid, front: win.isFocused(), bounds: win.getBounds() };
    writeFileSync(file(), JSON.stringify(now));
  });
}
