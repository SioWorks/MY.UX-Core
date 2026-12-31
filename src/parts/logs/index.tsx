import { definePart } from "@myux/kit";
import { toldInLog } from "./changed";
import { DraftPage, DraftReads } from "./Draft";
import { Example } from "./Example";
import { LogBlock, LogRow } from "./List";
import { LogsMenu, LogsNow } from "./LogsMenu";
import { LogHead, LogView } from "./LogView";
import { isLog, sameLog } from "./read";
import { RULES, RULES_TEXT } from "./rules";
import { LogsTile, useLogPieces } from "./Tile";
import { LogTurns } from "./Turns";
import { carried } from "./write";
import "./logs.css";

// SESSION LOGS, a module for the Desk: every session with an AI written down, prompt by prompt.
// A log is a note like any other; added to a home, the module shows it as a log where notes are
// shown, makes new ones, and takes the next prompt into its slot. It has no tab: what is a file
// you open belongs in the Desk. It takes everything from the kit, as any part does.
export default definePart({
  Tile: LogsTile,
  sizes: ["m", "l", "s"],
  usePieces: useLogPieces,
  Now: LogsNow,
  pages: [],
  forNotes: {
    fits: isLog,
    name: "Log",
    same: sameLog,
    told: toldInLog,
    carry: carried,
    View: LogView,
    Head: LogHead,
    Side: LogTurns,
    Row: LogRow,
    Block: LogBlock,
    Menu: LogsMenu,
    Page: DraftPage,
    PageSide: DraftReads,
  },
  module: {
    what: "Keep every session with an AI, with what you asked and what it answered.",
    brain: "Sessions",
    brainFor: "A brain for your sessions",
    rules: {
      name: RULES,
      text: RULES_TEXT,
      what: "your rules for how an AI writes a session down",
    },
    line: (rules) => `Read my rules for our session logs before you answer: ${rules}`,
    guide: [
      {
        title: "New log",
        text: "Pick a series and a model, choose what the AI reads first, and write your first prompt.",
      },
      {
        title: "Start your AI",
        text: "Start your AI in your home folder and paste the opening line.",
      },
      {
        title: "Work",
        text: "The AI writes each answer into the log, and you can watch it grow.",
      },
      {
        title: "Finish",
        text: "Tell the AI that the session is over. It writes a summary, and the next session starts from there.",
      },
    ],
    stays: "You can remove it any time. Your logs stay in your folder as plain notes.",
    Picture: Example,
  },
  icon: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 5.5h15v10.5H10l-4 3.5V16H4.5zM8.5 9.5h7M8.5 12.5h4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
});
