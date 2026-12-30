import { definePart } from "@myux/kit";
import { ToolboxPage } from "./Page";
import { ToolboxPicture } from "./Picture";
import { Sign } from "./signs";
import { ToolboxTile, useToolboxPieces } from "./Tile";
import { ToolboxMenu, ToolboxNow } from "./ToolboxMenu";
import { ToolboxBadge } from "./waits";
import "./toolbox.css";
import "./find.css";

// THE TOOLBOX, a module with a tab of its own: what an AI goes by, knows and can — rules, skills,
// connectors, plugins — in layers from a kind down to its words, and each one's switch.
export default definePart({
  Tile: ToolboxTile,
  sizes: ["m", "l", "s"],
  usePieces: useToolboxPieces,
  Menu: ToolboxMenu,
  Now: ToolboxNow,
  Badge: ToolboxBadge,
  pages: [{ id: "layers", title: "The layers", Page: ToolboxPage }],
  module: {
    what: "What your AI knows and can: skills, connectors and plugins.",
    room: "skills",
    guide: [
      {
        title: "A skill is something you explain once",
        text: "How a thing is done, in a file of its own. An AI sees one line of it at the start, and reads the rest when a task fits.",
      },
      {
        title: "Make one",
        text: "Its name, and when it is for. How it goes you write in the Desk, or your AI does.",
      },
      {
        title: "Try a sentence",
        text: "Type what you would say, and see which skill opens. Your own AI is asked, with the key under API.",
      },
      {
        title: "Switch it on",
        text: "MY.UX puts a shortcut to it where your AI looks for skills. Switched off, the shortcut goes; the skill stays in your home.",
      },
      {
        title: "See what else is there",
        text: "Connectors, through which an AI uses other programs, and plugins, which bring skills, connectors and more in one box. Each with what it costs at every start.",
      },
      {
        title: "Take one from GitHub",
        text: "Paste its link or find it by a word, read it first, and take only what you want. It lies in your home, in borrowed/, and stays as you took it. What runs by itself is left out.",
      },
      {
        title: "See what is new in it",
        text: "MY.UX tells you when a part you took is another on GitHub. Read what changed, line by line, then take it or stay with what you have.",
      },
      {
        title: "Read what is in it",
        text: "Every file of a skill or a plugin, what a connector can do, and what a plugin runs by itself. Only to read; your own you write in the Desk.",
      },
    ],
    stays:
      "Take it out again at any time. Your skills stay in your home, and those switched on stay on.",
    Picture: ToolboxPicture,
  },
  icon: <Sign of="box" />,
});
