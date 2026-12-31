import { Button, Entry, Heading, nameOf, useColoured, useNotesAdded, usePart } from "@myux/kit";
import { useGlance } from "./glance";
import { brainStyle } from "./Spine";

// THE DESK'S MENU, at its place in the bar: every brain in its own colour, a press away; the notes
// that changed outside since they were looked at; what the other parts add there — the logs, those
// still being worked in; and a new note.

/** How many brains, and how many changed notes, it names. */
const BRAINS = 6;
const CHANGED = 3;

export function DeskMenu() {
  const { open } = usePart();
  const glance = useGlance();
  const added = useNotesAdded();
  const coloured = useColoured();
  if (!glance) return null;
  if (glance.brains.length === 0)
    return (
      <Heading
        action={
          <Button main onClick={() => open()}>
            Make your first one
          </Button>
        }
      >
        Your notes live in brains.
      </Heading>
    );
  const dark = document.documentElement.dataset.mode === "dark";
  const more = glance.brains.length - BRAINS;
  return (
    <>
      <Heading action={<Button onClick={() => open(undefined, "new:note")}>+ New note</Button>}>
        Brains
      </Heading>
      <div className="desk-menu-brains">
        {glance.brains.slice(0, BRAINS).map((b) => (
          <button
            key={b.name}
            type="button"
            className="desk-menu-brain"
            style={brainStyle(b.name, dark)}
            onClick={() => open(undefined, `brain:${b.name}`)}
          >
            <span>{b.name}</span>
            <b>{b.notes}</b>
          </button>
        ))}
      </div>
      {more > 0 && <Entry onClick={() => open()}>and {more} more</Entry>}
      {glance.outside.length > 0 && (
        <>
          <Heading>Changed outside</Heading>
          {glance.outside.slice(0, CHANGED).map((path) => (
            <Entry
              key={path}
              {...coloured(path)}
              end={path.split("/")[1]}
              onClick={() => open(undefined, `note:${path}`)}
            >
              {nameOf(path)}
            </Entry>
          ))}
          {glance.outside.length > CHANGED && (
            <Entry onClick={() => open()}>and {glance.outside.length - CHANGED} more</Entry>
          )}
        </>
      )}
      {added.map(
        ({ id, Menu }) =>
          Menu && <Menu key={id} onPage={(brain) => open(undefined, `page:${id}/${brain}`)} />,
      )}
    </>
  );
}
