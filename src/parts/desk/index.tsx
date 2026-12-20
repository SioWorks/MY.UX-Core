import { definePart } from "@myux/kit";
import { DeskPage } from "./DeskPage";
import { DeskBadge, DeskTile } from "./Tile";

// THE DESK, a built-in part: the brains — folders of notes — read and written.
// It takes everything from the kit, as any part does; its card is the "myux"
// section of its package.json.
export default definePart({
  Tile: DeskTile,
  Badge: DeskBadge,
  pages: [{ id: "brains", title: "Brains", Page: DeskPage }],
  wide: true,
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
