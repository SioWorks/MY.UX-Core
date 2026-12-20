import { definePart, usePart } from "@myux/kit";

// An example part for MY.UX's own check: it needs nothing, so it is given no notes.
function Tile() {
  return <p>The example's tile.</p>;
}

function Page() {
  const { notes, card } = usePart();
  return (
    <p>
      {card.name}'s page. Notes given: {notes ? "yes" : "no"}.
    </p>
  );
}

export default definePart({ Tile, pages: [{ id: "main", title: "Example", Page }] });
