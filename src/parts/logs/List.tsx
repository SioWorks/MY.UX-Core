import { Button, Count, nameOf, usePart } from "@myux/kit";
import { begin } from "./Draft";
import { useLogs } from "./library";
import { draft } from "./place";
import type { LogInfo } from "./read";
import { Strip } from "./Strip";

// THE LOGS IN THE DESK'S SIDE: above the tree of a brain that holds logs, those still being
// worked in and New log; in the tree, a log's row with its session, its title and its shape.

const State = ({ log }: { log: LogInfo }) => (
  <span className={`logs-row-state ${log.finished ? "good" : "now"}`}>
    <span className="mx-quiet">{log.finished ? "finished" : "ongoing"}</span>
  </span>
);

export function LogRow({ path }: { path: string }) {
  const log = useLogs()?.logs.find((l) => l.path === path);
  if (!log) return <span className="logs-row-title">{nameOf(path)}</span>;
  return (
    <span className="logs-row">
      <span className="logs-row-session">{log.session ?? "—"}</span>
      <span className="logs-row-text">
        <b className="logs-row-title">{log.title}</b>
        <Strip words={log.words} />
      </span>
      <State log={log} />
    </span>
  );
}

export function LogBlock({
  brain,
  open,
  page,
  onOpen,
  onPage,
}: {
  brain: string;
  open: string | null;
  page: boolean;
  onOpen: (path: string) => void;
  onPage: () => void;
}) {
  const library = useLogs();
  const { home } = usePart();
  const now = draft.use();
  if (!library) return null;
  const holds =
    library.logs.some((l) => l.brain === brain) || library.rules?.split("/")[1] === brain;
  if (!holds) return null;
  const ongoing = library.ongoing.filter((l) => l.brain === brain);
  return (
    <section className="logs-block" aria-label="Logs">
      <div className="logs-block-head">
        {ongoing.length ? "Ongoing" : "Logs"}
        {ongoing.length > 0 && <Count>{ongoing.length}</Count>}
        <Button
          main={page || library.logs.length === 0}
          onClick={() => {
            begin(home.key, library, brain, open);
            onPage();
          }}
        >
          + New log
        </Button>
      </div>
      {page && now && (
        <div className="logs-ongoing ghost">
          <span className="logs-row-title">{now.prompt.trim().split("\n")[0] || "New log"}</span>
          <small>not made yet</small>
        </div>
      )}
      {ongoing.map((l) => (
        <button
          key={l.path}
          type="button"
          className="logs-ongoing"
          aria-current={!page && l.path === open}
          onClick={() => onOpen(l.path)}
        >
          <span className="logs-row-session" title={l.session ?? undefined}>
            {l.session ?? "—"}
          </span>
          <span className="logs-row-title">{l.title}</span>
          <State log={l} />
        </button>
      ))}
    </section>
  );
}
