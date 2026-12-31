import {
  Button,
  Field,
  nameOf,
  Panel,
  type PartNotes,
  REFUSED,
  type Refusal,
  Select,
  usePart,
} from "@myux/kit";
import type { CSSProperties } from "react";
import { tint } from "./colour";
import { type Library, useLogs } from "./library";
import {
  freeLetters,
  holdsPrompt,
  type LogPlan,
  lettersOf,
  lettersRefused,
  planLog,
  takenBy,
  tidied,
} from "./newlog";
import { PromptField } from "./PromptField";
import { changeDraft, type Draft, draft as kept, made, tellDraft } from "./place";
import { ReadsFirst } from "./ReadsFirst";
import {
  type BrainLogs,
  isArchived,
  isLog,
  LOGS_FOLDER,
  type LogInfo,
  newestFirst,
  SUMMARIES_FOLDER,
  seriesOf,
} from "./read";
import { type ListChange, readFirstOf, rewritten } from "./reading";
import { useReading } from "./useReading";
import { HIDES } from "./write";

// A NEW LOG, ON THE PAGE WHERE IT WILL LIVE: its first page before it is made — the session
// outlined, its name in grey until the AI gives the title, the model under its head, and the
// first prompt, with the page to itself. What is written here is kept for its brain until the
// log is made or it is let go. Its series is chosen there; a new series is named there,
// and its letters, given by its name, can be changed in the session's own sign — never to letters
// another series has. Beside it, what its AI reads first. "Make the log" writes it, never over a
// file, and the series' list of what is read first where it was changed.

const NEW = "";
/** No draft: nothing changed, nothing named. */
const NOTHING: Pick<Draft, "add" | "out" | "reads"> = { add: [], out: [], reads: [] };

/** The series a draft is in, and its logs: a new series named like one there is that one. */
function seriesOfDraft(draft: Draft, brains: BrainLogs[]): { path: string; logs: LogInfo[] } {
  const all = brains.flatMap((b) => b.series).filter((s) => !s.archived);
  if (draft.series) {
    const s = all.find((x) => x.path === draft.series);
    return { path: draft.series, logs: s?.logs ?? [] };
  }
  const named = draft.name.trim();
  const same = all.find(
    (s) => s.path.split("/")[1] === draft.brain && s.name.toLowerCase() === named.toLowerCase(),
  );
  return same
    ? { path: same.path, logs: same.logs }
    : { path: `brains/${draft.brain}/${named}`, logs: [] };
}

/** The log as it will be, and its series' letters: whether they are still open, and why they cannot be these. */
type Planned = {
  plan: LogPlan;
  open: boolean;
  own: string;
  no: string | null;
  /** The prompt would break the log. */
  broken: boolean;
};

function planOf(draft: Draft, library: Library, day: Date): Planned {
  const { brains, logs: every } = library;
  const { path, logs } = seriesOfDraft(draft, brains);
  const { prompt, model, reads } = draft;
  const taken = takenBy(every);
  const open = lettersOf(logs) === null;
  // what the name gives, until the person gives others
  const own = freeLetters(path.split("/").pop() ?? "", taken);
  const letters = tidied(draft.letters ?? "") || own;
  const named = Boolean(draft.series || draft.name.trim() || draft.letters?.trim());
  const summaries = library.summaries.get(path);
  const plan = planLog({ series: path, logs, summaries, letters, prompt, model, day, reads });
  return {
    plan,
    broken: !holdsPrompt(plan.text, prompt),
    open,
    own,
    no: open && named ? lettersRefused(letters, taken) : null,
  };
}

const readyToMake = (draft: Draft, { no, broken }: Planned): boolean =>
  Boolean(draft.prompt.trim() && draft.model.trim() && (draft.series || draft.name.trim())) &&
  no === null &&
  !broken;

/** The models the home's logs name, the newest log's first. */
const modelsOf = (library: Library) => [
  ...new Set([...library.logs].sort(newestFirst).flatMap((l) => (l.model ? [l.model] : []))),
];

/**
 * A new log begun in this brain: in the series of the log open, else of the brain's newest log;
 * its model that series' last. One begun before and not made stands, with what was written.
 */
export function begin(home: string, library: Library, brain: string, open: string | null): void {
  const had = kept.of(home, brain);
  if (had) {
    // its series deleted or renamed meanwhile: it is chosen again
    const there = library.brains.some((b) => b.series.some((s) => s.path === had.series));
    kept.set(there ? had : { ...had, series: null });
    return;
  }
  const here = library.logs.filter((l) => l.brain === brain && !l.archived).sort(newestFirst);
  const byDay = library.ongoing.find((l) => l.brain === brain && !l.archived);
  // the log open says its series by where it lies: one just made is not in the library yet
  const lies = open && isLog(open) && !isArchived(open) ? seriesOf(open) : null;
  const series = lies?.startsWith(`brains/${brain}/`) ? lies : (byDay ?? here[0])?.series;
  const just = made.get();
  const unread = just && !library.logs.some((l) => l.path === just.path) ? just : null;
  kept.set({
    home,
    brain,
    series: series ?? null,
    name: "",
    letters: null,
    model:
      (unread && seriesOf(unread.path) === series ? unread.model : null) ??
      here.find((l) => l.series === series && l.model)?.model ??
      modelsOf(library)[0] ??
      "",
    prompt: "",
    ...NOTHING,
    busy: false,
    refused: null,
  });
}

/** Writes the series' list as it was changed beside the draft; read again once when it changed in between. */
async function writeFirst(
  notes: PartNotes,
  series: string,
  change: ListChange,
): Promise<Refusal | null> {
  if (!change.add.length && !change.out.length) return null;
  const all = await notes.all();
  if (!all.ok) return all.reason;
  const path = readFirstOf(series);
  for (let tries = 0; ; tries++) {
    const read = await notes.read(path);
    if (!read.ok && read.reason !== "missing") return read.reason;
    const text = rewritten(read.ok ? read.value.text : null, series, change, all.value);
    if (text === null) return null;
    const based = read.ok ? read.value.version : null;
    const saved = await notes.save(path, text, based, "Chosen in New log");
    if (saved.ok) return null;
    if (tries || (saved.reason !== "changed" && saved.reason !== "exists")) return saved.reason;
  }
}

/** The folders of a new series, the log, and the series' list where it was changed: the log first, so a log that is refused leaves the list as it was. The refusal, or null and what else could not be written. */
async function writeLog(
  notes: PartNotes,
  draft: Draft,
  { path, text }: LogPlan,
  isNew: boolean,
): Promise<{ refused: Refusal } | { refused: null; list: Refusal | null }> {
  const series = path.split("/").slice(0, -2).join("/");
  if (isNew)
    for (const f of [series, `${series}/${LOGS_FOLDER}`, `${series}/${SUMMARIES_FOLDER}`]) {
      const r = await notes.makeFolder(f);
      if (!r.ok && r.reason !== "exists") return { refused: r.reason };
    }
  const r = await notes.save(path, text, null);
  if (!r.ok) return { refused: r.reason };
  return { refused: null, list: await writeFirst(notes, series, draft) };
}

/** The draft, and all that is worked out from it. */
function useDraft() {
  const library = useLogs();
  const draft = kept.use();
  if (!library || !draft) return null;
  const planned = planOf(draft, library, new Date());
  return { library, draft, planned, plan: planned.plan };
}

export function DraftPage({
  onOpen,
  onClose,
}: {
  onOpen: (path: string) => void;
  onClose: () => void;
}) {
  const { notes } = usePart();
  const now = useDraft();
  if (!now || !notes) return <div />;
  const { library, draft, planned, plan } = now;
  const written = draft.prompt.trim() !== "";
  const series = library.brains
    .filter((b) => b.brain === draft.brain)
    .flatMap((b) => b.series)
    .filter((s) => !s.archived);

  const make = async () => {
    const refuse = (r: Refusal) =>
      tellDraft(draft, {
        busy: false,
        refused: r === "exists" ? "There's already a log with that name." : REFUSED[r],
      });
    tellDraft(draft, { busy: true, refused: null });
    // planned anew: the page may have stood open past midnight
    const { path, text, ...rest } = planOf(draft, library, new Date()).plan;
    const folder = path.split("/").slice(0, -2).join("/");
    const isNew = !series.some((s) => s.path === folder);
    try {
      const done = await writeLog(notes, draft, { path, text, ...rest }, isNew);
      if (done.refused) return refuse(done.refused);
      const { list } = done;
      made.set({
        path,
        model: draft.model.trim(),
        said:
          list && `The list of what this series reads first couldn't be changed. ${REFUSED[list]}`,
      });
    } catch {
      return refuse("computer");
    }
    // another brain opened meanwhile stays open
    if (kept.drop(draft)) onOpen(path);
  };
  const why =
    planned.no ??
    (written && planned.broken ? `You can't make the log yet: ${HIDES}` : null) ??
    draft.refused;

  const where = plan.path.split("/").slice(1, -1).join("/");
  const seriesName = plan.path.split("/").at(-3) ?? "";
  return (
    <Panel className="logs-open" aria-label="New log">
      <header className="logs-head">
        <span
          className="logs-session draft"
          style={{ "--series": tint(seriesName).fill } as CSSProperties}
        >
          {planned.open ? (
            <>
              <input
                className="logs-letters"
                aria-label="The series' letters"
                aria-invalid={planned.no !== null}
                title="The series' letters. You can change them until its first log is made"
                maxLength={16}
                spellCheck={false}
                placeholder={planned.own}
                value={draft.letters ?? planned.own}
                onFocus={(e) => e.target.select()}
                onChange={(e) => changeDraft({ letters: e.target.value, refused: null })}
                // left empty, the name gives them again
                onBlur={(e) => {
                  if (!tidied(e.target.value)) changeDraft({ letters: null });
                }}
              />
              {plan.session.slice(plan.code.length)}
            </>
          ) : (
            plan.session
          )}
        </span>
        <div className="logs-head-text">
          <h2 className="logs-provisional">{written ? plan.title : "New log"}</h2>
        </div>
        <Button
          disabled={draft.busy}
          onClick={() => {
            kept.drop(draft);
            onClose();
          }}
        >
          Cancel
        </Button>
        <Button
          main
          disabled={!readyToMake(draft, planned) || draft.busy}
          onClick={() => void make()}
        >
          Make the log
        </Button>
      </header>
      <div className="logs-draft-meta">
        <span>{plan.date}</span>
        <span className="logs-inline">
          <span>Series</span>
          <Select
            aria-label="Series"
            value={draft.series ?? NEW}
            onChange={(e) =>
              // another series has its own list
              changeDraft({
                series: e.target.value || null,
                letters: null,
                add: [],
                out: [],
                refused: null,
              })
            }
          >
            {series.map((s) => (
              <option key={s.path} value={s.path}>
                {s.name}
              </option>
            ))}
            <option value={NEW}>New series…</option>
          </Select>
        </span>
        {draft.series === null && (
          <span className="logs-inline">
            <span>Name</span>
            <Field
              aria-label="New series' name"
              value={draft.name}
              onChange={(e) => changeDraft({ name: e.target.value, refused: null })}
            />
          </span>
        )}
        <span className="logs-inline">
          <span>Model</span>
          <Field
            aria-label="Model"
            list="logs-models"
            value={draft.model}
            onChange={(e) => changeDraft({ model: e.target.value })}
          />
          <datalist id="logs-models">
            {modelsOf(library).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </span>
        {seriesName && <span className="logs-where">{where}</span>}
      </div>
      {why && (
        <p className="logs-refused" role="status">
          {why}
        </p>
      )}
      <div className="logs-sheet draft">
        <section className="logs-turn" aria-label="Turn 1">
          <div className="logs-turn-n">1</div>
          <div className="logs-turn-body">
            <PromptField
              key={`${draft.home}/${draft.brain}`}
              name={`${draft.home}/${draft.brain}`}
              label="First prompt"
              autoFocus
              readOnly={draft.busy}
              value={draft.prompt}
              onChange={(prompt) => changeDraft({ prompt })}
            />
          </div>
        </section>
      </div>
    </Panel>
  );
}

/** Beside the draft: what the session's AI reads first, the series' list and this session's own changed there. */
export function DraftReads() {
  const now = useDraft();
  const { add, out, reads } = now?.draft ?? NOTHING;
  const series = now?.plan.path.split("/").slice(0, -2).join("/") ?? "";
  const reading = useReading(series, add, out, reads);
  if (!now) return <div />;
  return (
    <ReadsFirst
      reading={reading}
      series={series.split("/")[2] ? nameOf(series) : ""}
      onSeries={(key, there) =>
        changeDraft(
          there
            ? { out: out.filter((k) => k !== key), add: out.includes(key) ? add : [...add, key] }
            : { add: add.filter((k) => k !== key), out: add.includes(key) ? out : [...out, key] },
        )
      }
      onSession={(path, there) =>
        changeDraft({ reads: there ? [...reads, path] : reads.filter((p) => p !== path) })
      }
    />
  );
}
