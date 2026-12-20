import { definePart } from "@myux/kit";

// A part made for another plug: it is listed, and never loaded.
function Tile() {
  return <p>The old part's tile.</p>;
}

export default definePart({ Tile, pages: [{ id: "main", title: "Old", Page: Tile }] });
