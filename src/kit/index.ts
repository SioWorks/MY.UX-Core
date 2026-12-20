// THE KIT: everything a part takes from the core, and nothing else. A part
// imports only from "@myux/kit" — so the way parts join the core can change
// later without a part being rewritten.

// The look: its faces, carried inside the program, and its values.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./look.css";

export type {
  Change,
  FoundationFile,
  Hit,
  Look,
  Mode,
  Moved,
  Note,
  NoteEntry,
  Pointer,
  Refusal,
  Result,
} from "../shared/bridge";
export type { Link } from "../shared/links";
export { linksIn, nameOf, relativeLink, resolve } from "../shared/links";
export { shortcutLabel, useShortcut } from "./keys";
export { colourOfName, type NameColour, paletteFrom } from "./ladder";
export type { Palette, Tokens } from "./palettes";
export {
  AUTO,
  applyLook,
  DEFAULT_LOOK,
  hueOfPicture,
  LOOK_LAID,
  onSystemMode,
  PALETTES,
  paletteOf,
  shownMode,
  tokensNow,
  tokensOf,
  varsOf,
} from "./palettes";
export type { PartCard, PartContext, PartDefinition, PartNeed, PartNotes, PartPage } from "./part";
export { definePart, PLUG, usePart } from "./part";
export type { Tone } from "./pieces";
export {
  Button,
  Count,
  Field,
  Figure,
  Label,
  Panel,
  Pill,
  Segments,
  Select,
  TextArea,
  Title,
} from "./pieces";
