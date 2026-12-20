import { definePart } from "@myux/kit";

// A part that breaks, on purpose: its tile throws. The house must stand.
function Tile(): never {
  throw new Error("broken on purpose");
}

export default definePart({ Tile, pages: [{ id: "main", title: "Breaks", Page: Tile }] });
