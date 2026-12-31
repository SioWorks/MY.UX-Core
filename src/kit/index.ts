// THE KIT: everything a part takes from the core, and nothing else. A part
// imports only from "@myux/kit" — so the way parts join the core can change
// later without a part being rewritten.

// The look: its faces, carried inside the program, and its values.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./look.css";

export type { AiRefusal, AiResult, AiUse, ModelUsed } from "../shared/ai";
export {
  BORROWED,
  CARE,
  CARE_SKILL,
  connectorPart,
  type Finds,
  type HeldAt,
  type Inner,
  isOffAt,
  type Licence,
  LOOKED,
  type LookedAt,
  type LookFor,
  type News,
  type NewsFile,
  type OnOffer,
  partsOf,
  type Wanted,
} from "../shared/borrowed";
export type {
  BrainHolds,
  Change,
  Differs,
  FoundationFile,
  Hit,
  Look,
  Looked,
  Measured,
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
export {
  type Changed,
  type ChangeKind,
  changedIn,
  type ToldChange,
  tellChanges,
  toldLines,
} from "../shared/changed";
export { COLOURS, type Coloured, type ColourId } from "../shared/colours";
export type { TileSize } from "../shared/deck";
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
export { linksIn, linkTo, nameOf, normalise, relativeLink, resolve } from "../shared/links";
export { FIRST_LOOK as DEFAULT_LOOK } from "../shared/look";
export { type Piece, piecesBetween, type Room, tokensIn } from "../shared/pieces";
export type {
  Ability,
  Beside,
  Brought,
  Connector,
  MySkill,
  Opened,
  Reading,
  Run,
  Skill,
  SkillAi,
  SkillSet,
  Toolbox,
} from "../shared/skills";
export {
  fileAt,
  isSkillName,
  LINE_LIMIT,
  SKILL_AIS,
  SKILL_FILE,
  SKILLS,
  skillNameOf,
} from "../shared/skills";
export { daysAgo, when } from "../shared/when";
export { wordsIn } from "../shared/words";
export type { Marks, Written, WrittenPlace } from "../shared/written";
export { linesOf, placeOf, stepsBetween, tallyOf, typedIn, wroteIn } from "../shared/written";
export { useCopied } from "./copied";
export { type PartColours, useColoured, useColours } from "./eight";
export { holdsMod, shortcutLabel, useShortcut } from "./keys";
export { colourOfName, type NameColour, paletteFrom } from "./ladder";
export { Menu, type MenuItem } from "./Menu";
export { markdown, markdownWords } from "./markdown";
export { useNewest } from "./newest";
export { inOrder, type PartOrder, useOrder } from "./order";
export type { Palette, Tokens } from "./palettes";
export {
  AUTO,
  applyLook,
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
  Asked,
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
  PartSkills,
  PieceOffer,
  RoomModule,
} from "./part";
export {
  definePart,
  PLUG,
  useAsked,
  useModel,
  useNoteAsked,
  useNotesAdded,
  usePart,
} from "./part";
export type { Tone } from "./pieces";
export {
  Button,
  Count,
  Entry,
  Field,
  Figure,
  Heading,
  Label,
  Panel,
  Pill,
  Segments,
  Select,
  TextArea,
  Title,
} from "./pieces";
export { type SharedLook, shareLook, useShared } from "./shared";
export { ownText, type TextOwner } from "./texts";
export { CorrectedWords, useWriting, Writing, type WritingState } from "./Writing";
export { AI_REFUSED, GITHUB_REFUSED, PICTURE_REFUSED, REFUSED } from "./words";
