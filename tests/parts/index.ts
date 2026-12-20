import { parts as builtIn } from "../../src/parts";
import breaks from "./breaks";
import breaksPackage from "./breaks/package.json";
import example from "./example";
import examplePackage from "./example/package.json";
import old from "./old";
import oldPackage from "./old/package.json";

// THE PARTS OF A CHECK BUILD (`npm run build:check`): MY.UX's own, and three
// example parts — one that fits, one that breaks, one made for another plug.
export const parts = [
  ...builtIn,
  { pkg: examplePackage as unknown, definition: example },
  { pkg: breaksPackage as unknown, definition: breaks },
  { pkg: oldPackage as unknown, definition: old },
];
