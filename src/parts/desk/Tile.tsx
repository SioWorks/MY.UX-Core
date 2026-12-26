import { Button, Count, Figure, Label, Pill, Title, usePart } from "@myux/kit";
import { useGlance } from "./glance";

// THE DESK'S TILE: the notes and the brains they are in; what changed outside
// since you looked, as the one bright tile; the foundation; and how many notes
// changed on each of the last seven days. Only what there is.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function DeskTile() {
  const { open } = usePart();
  const glance = useGlance();
  if (!glance) return null;
  if (glance.brains.length === 0) {
    return (
      <div className="desk-tile-main" style={{ marginTop: 12 }}>
        <Title>Your notes live in brains, a folder for each subject.</Title>
        <div>
          <Button main onClick={() => open()}>
            Make the first one
          </Button>
        </div>
      </div>
    );
  }
  const most = Math.max(1, ...glance.week.map((d) => d.count));
  const changed = glance.week.reduce((a, d) => a + d.count, 0);
  const found = glance.foundation.filter((f) => f.inside && f.there).length;
  return (
    <div className="desk-tile">
      <div className="desk-tile-main">
        <Label>
          {plural(glance.notes, "note", "notes")} in{" "}
          {plural(glance.brains.length, "brain", "brains")}
        </Label>
        <div className="desk-tile-figure">
          <Figure size={52}>{glance.notes}</Figure>
          {changed > 0 && <Pill tone="good">{changed} changed this week</Pill>}
        </div>
        <div className="desk-tile-brains">
          {glance.brains.map((b) => (
            <div key={b.name} className="desk-tile-brain">
              <b>{b.name}</b>
              <span className="n">{b.notes}</span>
              <small>{b.last ? `${b.notes === 1 ? "note" : "notes"} · ${b.last}` : "empty"}</small>
            </div>
          ))}
        </div>
        <div>
          <Button main onClick={() => open()}>
            Open the Desk
          </Button>
        </div>
      </div>
      <div className="desk-tile-side">
        <div className="desk-tile-stats">
          <div className="desk-tile-stat glow">
            <Label>Changed outside</Label>
            <div className="mx-figure">{glance.outside}</div>
            <span>since you looked</span>
          </div>
          <div className="desk-tile-stat">
            <Label>Foundation</Label>
            <div className="mx-figure">{found}</div>
            {found ? <Pill tone="good">always read</Pill> : <Pill tone="now">none</Pill>}
          </div>
        </div>
        <div className="desk-tile-week">
          <Label>Changed, the last seven days</Label>
          <div className="bars">
            {glance.week.map((d, i) => (
              <div
                key={d.day + String(i)}
                className={`bar${i === 6 ? " today" : ""}`}
                title={plural(d.count, "note", "notes")}
              >
                <i style={{ height: `${(d.count / most) * 100}%` }} />
                {d.day}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The Desk's count on its tab: its notes — none shown while there are none. */
export function DeskBadge() {
  const glance = useGlance();
  return glance?.notes ? <Count key={glance.notes}>{glance.notes}</Count> : null;
}
