import desk from "./desk";
import deskPackage from "./desk/package.json";
import github from "./github";
import githubPackage from "./github/package.json";
import logs from "./logs";
import logsPackage from "./logs/package.json";
import toolbox from "./toolbox";
import toolboxPackage from "./toolbox/package.json";

// THE BUILT-IN PARTS: the AI workbench MY.UX carries. Each is listed here with
// its package.json, where its card is; the plug reads and checks the card.
export const parts = [
  { pkg: deskPackage as unknown, definition: desk },
  { pkg: logsPackage as unknown, definition: logs },
  { pkg: githubPackage as unknown, definition: github },
  { pkg: toolboxPackage as unknown, definition: toolbox },
];
