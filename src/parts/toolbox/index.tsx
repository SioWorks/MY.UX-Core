import { definePart } from "@myux/kit";
import { ToolboxPage } from "./Page";
import { ToolboxPicture } from "./Picture";
import { Sign } from "./signs";
import { ToolboxTile, useToolboxPieces } from "./Tile";
import { ToolboxMenu, ToolboxNow } from "./ToolboxMenu";
import "./toolbox.css";

// THE TOOLBOX, a module with a tab of its own: what an AI knows and can beside its rules — skills,
// plugs, plugins — on shelves, how they hang together, and each one's switch.
export default definePart({
  Tile: ToolboxTile,
  sizes: ["m", "l", "s"],
  usePieces: useToolboxPieces,
  Menu: ToolboxMenu,
  Now: ToolboxNow,
  pages: [{ id: "shelves", title: "The shelves", Page: ToolboxPage }],
  module: {
    what: "What your AI knows and can: skills, plugs and plugins.",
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
        text: "Plugs, through which an AI uses other programs, and plugins, which bring skills and plugs along. Each with what it costs at every start.",
      },
    ],
    stays:
      "Take it out again at any time. Your skills stay in your home, and those switched on stay on.",
    Picture: ToolboxPicture,
  },
  icon: <Sign of="box" />,
});
