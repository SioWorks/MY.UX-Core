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
    what: "What your AI has besides your rules: skills, connectors and plugins.",
    room: "skills",
    guide: [
      {
        title: "A skill is something you explain once",
        text: "It's a file that says how something is done. An AI sees one line of it at the start and reads the rest when it fits the task.",
      },
      {
        title: "Make one",
        text: "Give it a name and say when to use it. You or your AI write the rest in the Desk.",
      },
      {
        title: "Try a sentence",
        text: "Type what you'd say and see which skill opens. This asks your own AI, with the key under API.",
      },
      {
        title: "Switch it on",
        text: "MY.UX puts a shortcut where your AI looks for skills. When you switch the skill off, the shortcut goes and the skill stays in your home.",
      },
      {
        title: "See what else is there",
        text: "Connectors let an AI use other programs. Plugins bring skills, connectors and more in one box. You see what each one costs at every start.",
      },
      {
        title: "Take one from GitHub",
        text: "Paste its link or search for it, read it first, and take only what you want. It goes into borrowed/ in your home and stays the way you took it. Anything that runs by itself is left out.",
      },
      {
        title: "See what's new in it",
        text: "MY.UX tells you when a part you took has changed on GitHub. Read the changes line by line, then take them or stay with what you have.",
      },
      {
        title: "Read what's in it",
        text: "You can read every file of a skill or a plugin, what a connector can do, and what a plugin runs by itself. You can't change them here. Your own skills you write in the Desk.",
      },
    ],
    stays:
      "You can remove it any time. Your skills stay in your home, and the ones that are on stay on.",
    Picture: ToolboxPicture,
  },
  icon: <Sign of="box" />,
});
