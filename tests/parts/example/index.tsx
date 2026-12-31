import { definePart, usePart } from "@myux/kit";

// An example part for MY.UX's own check: it needs nothing, so it is given no notes.
function Tile() {
  return <p>The example's tile.</p>;
}

/** How often its page was drawn: the check sees that nothing but its own things draws it again. */
let drawn = 0;

function Page() {
  const { notes, card } = usePart();
  drawn += 1;
  return (
    <p data-drawn={drawn}>
      {card.name}'s page. Notes given: {notes ? "yes" : "no"}.
    </p>
  );
}

export default definePart({ Tile, pages: [{ id: "main", title: "Example", Page }] });
