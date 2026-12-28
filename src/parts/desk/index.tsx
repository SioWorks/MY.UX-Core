import { definePart } from "@myux/kit";
import { DeskMenu } from "./DeskMenu";
import { DeskPage } from "./DeskPage";
import { DeskBadge, DeskNow, DeskTile, useDeskPieces } from "./Tile";

// THE DESK, a built-in part: the brains — folders of notes — read and written.
// It takes everything from the kit, as any part does; its card is the "myux"
// section of its package.json. It is the part that shows a note another part asks for.
export default definePart({
  Tile: DeskTile,
  Badge: DeskBadge,
  Menu: DeskMenu,
  Now: DeskNow,
  pages: [{ id: "brains", title: "Brains", Page: DeskPage }],
  sizes: ["l", "m", "s"],
  usePieces: useDeskPieces,
  // the part that shows a note when another part asks
  showsNotes: true,
  icon: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
});
