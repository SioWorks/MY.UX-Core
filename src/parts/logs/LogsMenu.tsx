import { Button, Entry, Heading, useColoured, usePart } from "@myux/kit";
import { begin } from "./Draft";
import { useLogs } from "./library";

// THE LOGS IN THE DESK'S MENU: those still being worked in, each a press away, and a new one.

/** How many it names. */
const MOST = 4;

export function LogsMenu({ onPage }: { onPage: (brain: string) => void }) {
  const { home, showNote } = usePart();
  const library = useLogs();
  const coloured = useColoured();
  if (!library) return null;
  const { ongoing, rules, logs } = library;
  // where the logs are: the brain of the last one worked in, else the one that holds their rules
  const brain = ongoing[0]?.brain ?? rules?.split("/")[1] ?? logs[0]?.brain;
  if (!brain) return null;
  return (
    <>
      <Heading
        action={
          <Button
            onClick={() => {
              begin(home.key, library, brain, null);
              onPage(brain);
            }}
          >
            + New log
          </Button>
        }
      >
        {ongoing.length ? "Ongoing" : "Logs"}
      </Heading>
      {ongoing.slice(0, MOST).map((log) => (
        <Entry
          key={log.path}
          {...coloured(log.path)}
          sign={
            <span className="logs-row-session" title={log.session ?? undefined}>
              {log.session ?? "—"}
            </span>
          }
          onClick={() => showNote?.open(log.path)}
        >
          {log.title}
        </Entry>
      ))}
    </>
  );
}

/** How the logs stand, in a few words. */
export function LogsNow() {
  const library = useLogs();
  if (!library) return null;
  const { ongoing, logs } = library;
  if (ongoing.length) return `${ongoing.length} ongoing`;
  return logs.length ? `${logs.length} ${logs.length === 1 ? "log" : "logs"}` : null;
}
