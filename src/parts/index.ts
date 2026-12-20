import desk from "./desk";
import deskPackage from "./desk/package.json";

// THE BUILT-IN PARTS: the AI workbench MY.UX carries. Each is listed here with
// its package.json, where its card is; the plug reads and checks the card.
export const parts = [{ pkg: deskPackage as unknown, definition: desk }];
