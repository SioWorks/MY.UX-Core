// THE KIT: everything a part takes from the core, and nothing else. A part
// imports only from "@myux/kit" — so the way parts join the core can change
// later without a part being rewritten.

// The look: its faces, carried inside the program, and its values.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./look.css";

export type { AiRefusal, AiResult, AiUse, ModelUsed } from "../shared/ai";
export type {
  BrainHolds,
  Change,
  FoundationFile,
  Hit,
  Look,
  Mode,
  Moved,
  Note,
  NoteEntry,
  OwnFile,
  OwnFiles,
  Pointer,
  Refusal,
  Result,
} from "../shared/bridge";
export { COLOURS, type Coloured, type ColourId } from "../shared/colours";
export type {
  AboutGitHub,
  Check,
  CheckLine,
  CheckState,
  Checks,
  Coming,
  Commit,
  FileChange,
  FileLines,
  Find,
  GitHubRefusal,
  GitHubResult,
  Held,
  History,
  InCommit,
  Inside,
  Line,
  Live,
  Loose,
  NewRepository,
  Offer,
  Offers,
  OverThere,
  PageOf,
  Place,
  Proposal,
  Proposals,
  ReadBy,
  Release,
  Releases,
  Repositories,
  Repository,
  Sent,
  SignedIn,
  Standing,
  StartRead,
  TakenBack,
  ToCommit,
  ToPublish,
  ToPush,
  WhyFailed,
  Year,
} from "../shared/github";
export { HOME_ITSELF, onGitHub, sameRepository } from "../shared/github";
export { withoutImport } from "../shared/lines";
export type { Link } from "../shared/links";
export { linksIn, linkTo, nameOf, relativeLink, resolve } from "../shared/links";
export { type Piece, piecesBetween, tokensIn } from "../shared/pieces";
export type { Written, WrittenPlace } from "../shared/written";
export { linesOf, placeOf, tallyOf } from "../shared/written";
export { useCopied } from "./copied";
export { type PartColours, useColoured, useColours } from "./eight";
export { shortcutLabel, useShortcut } from "./keys";
export { colourOfName, type NameColour, paletteFrom } from "./ladder";
export { markdown, markdownWords } from "./markdown";
export { useNewest } from "./newest";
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
export type {
  BrainModule,
  Jump,
  Module,
  NoteAsked,
  NotesAdded,
  NotesAddition,
  PartAi,
  PartCard,
  PartContext,
  PartDefinition,
  PartGitHub,
  PartNeed,
  PartNotes,
  PartPage,
  RoomModule,
} from "./part";
export { definePart, PLUG, useModel, useNoteAsked, useNotesAdded, usePart } from "./part";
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
export { AI_REFUSED, GITHUB_REFUSED, REFUSED } from "./words";
