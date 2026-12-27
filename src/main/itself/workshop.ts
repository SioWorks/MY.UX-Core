import { existsSync } from "node:fs";
import path from "node:path";
import { app } from "electron";

// THE WORKSHOP: a MY.UX that is worked on, open beside the one that is used. A folder of MY.UX's
// code that holds a WORKSHOP.md is one. Started from there, MY.UX keeps what belongs to this
// computer in a place of its own, is served at a port of its own while it is worked on
// (`electron.vite.config.ts`), and says in its window what it is. Without that the system would
// take the two for one program, and the second would make way for the first.

const MARK = "WORKSHOP.md";

let workshop = false;
export const isWorkshop = (): boolean => workshop;

/** Asked before anything else: what is kept on this computer, and the one copy allowed at a time, go by the program's own place. A start that is told its place — a check's — is no workshop. */
export function setUpWorkshop(): void {
  workshop =
    !app.commandLine.hasSwitch("user-data-dir") && existsSync(path.join(app.getAppPath(), MARK));
  if (workshop) app.setPath("userData", `${app.getPath("userData")} Workshop`);
}
