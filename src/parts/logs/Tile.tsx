import { Button, Figure, Label, Pill, Title, usePart } from "@myux/kit";
import { useLogs } from "./library";
import { type LogInfo, newestFirst } from "./read";
import { Strip } from "./Strip";

// THE LOGS' TILE: how many logs are still being worked in, and those logs — each with its
// shape and how far it has come; a press opens it in the Desk. Without any, the newest log. Only
// what there is.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function LogsTile() {
  const { showNote, modules } = usePart();
  const library = useLogs();
  if (!library) return null;
  if (library.logs.length === 0) {
    return (
      <div className="logs-tile">
        <Title>{library.rules ? "No logs yet." : "Its brain is not there any more."}</Title>
        {!library.rules && modules && (
          <div>
            <Button onClick={modules}>Open Modules</Button>
          </div>
        )}
        {showNote && library.rules && (
          <div>
            <Button main onClick={() => library.rules && showNote.open(library.rules)}>
              Open the {showNote.where}
            </Button>
          </div>
        )}
      </div>
    );
  }
  const series = library.brains.reduce((n, b) => n + b.series.length, 0);
  const newest = [...library.logs].sort(newestFirst)[0];
  const shown: LogInfo[] = library.ongoing.length
    ? library.ongoing.slice(0, 3)
    : newest
      ? [newest]
      : [];
  return (
    <div className="logs-tile">
      <Label>
        {plural(library.logs.length, "log", "logs")} in {plural(series, "series", "series")}
      </Label>
      <div className="logs-tile-figure">
        <Figure size={52}>{library.ongoing.length}</Figure>
        <Pill tone="now">ongoing</Pill>
      </div>
      <div className="logs-tile-list">
        {shown.map((l) => (
          <button
            key={l.path}
            type="button"
            className="logs-tile-log"
            disabled={!showNote}
            onClick={() => showNote?.open(l.path)}
          >
            <span className="logs-row-session" title={l.session ?? undefined}>
              {l.session ?? "—"}
            </span>
            <span className="logs-row-text">
              <b className="logs-row-title">{l.title}</b>
              <Strip words={l.words} />
            </span>
            <span className="logs-tile-n">
              {l.filled} / {l.words.length}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
