import {
  Button,
  type ChangeKind,
  Count,
  type Differs,
  LOOK_LAID,
  nameOf,
  type PieceOffer,
  type TileSize,
  Title,
  toldLines,
  useColoured,
  useNotesAdded,
  usePart,
  when,
} from "@myux/kit";
import { type ReactNode, useMemo, useState, useSyncExternalStore } from "react";
import { type Counts, useCounts } from "./counts";
import { Dial } from "./Dial";
import { type Glance, type GlanceNote, useGlance } from "./glance";
import { placeIn } from "./place";
import { brainStyle } from "./Spine";
import "./tile.css";

// THE DESK'S TILE: every note on the dial, and beside it what is worth a press — the notes changed
// outside since you looked, by name, with what changed in them; the brain pressed, its newest;
// the note that was open last; what an AI always reads; the links that lead nowhere. Large, medium
// or small: the smaller, the less of it. Only what there is.

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** How large the dial is drawn, by the tile's size; and how many notes stand beside it, or brains. */
const ACROSS: Record<TileSize, number> = { l: 366, m: 212, s: 184 };
const ROWS: Record<TileSize, number> = { l: 5, m: 4, s: 0 };
const BRAINS = 5;

const inDark = () => document.documentElement.dataset.mode === "dark";
/** Whether the look is dark now; drawn again when another is laid. */
const useDark = () =>
  useSyncExternalStore((hear) => {
    window.addEventListener(LOOK_LAID, hear);
    return () => window.removeEventListener(LOOK_LAID, hear);
  }, inDark);

/** What changed in a note, in lines: added, changed, deleted; or that all of it is new. */
function Marks({ of }: { of: Differs }) {
  if (of.made) return <em className="good">new</em>;
  const many = (kind: ChangeKind) =>
    toldLines(of.changed).reduce((n, t) => n + (t.kind === kind ? t.many : 0), 0);
  const [added, changed, deleted] = [many("added"), many("changed"), many("deleted")];
  return (
    <>
      {added > 0 && <em className="good">+{added}</em>}
      {changed > 0 && <em className="now">±{changed}</em>}
      {deleted > 0 && <em className="needs">−{deleted}</em>}
    </>
  );
}

type Lost = { path: string; line?: number; to: string };

/** The links that lead nowhere, in every note, and the files an AI should always read that are not there. */
function lostIn(glance: Glance, counts: Counts): Lost[] {
  return [
    ...glance.foundation.flatMap((f) =>
      f.inside && !f.there && f.by ? [{ path: f.by, to: f.path }] : [],
    ),
    ...[...counts.notes.values()].flatMap(({ path, lost }) => lost.map((l) => ({ path, ...l }))),
  ];
}

/** What the Desk has for the deck: all brains on one dial, and each of them alone. */
export function useDeskPieces(): PieceOffer[] | null {
  const brains = useGlance()?.brains;
  return (
    useMemo(
      () => brains && [{ name: "All brains" }, ...brains.map(({ name }) => ({ of: name, name }))],
      [brains],
    ) ?? null
  );
}

/** One brain of the glance, as if there were no other; what belongs to the whole home is left out. */
function aloneIn(glance: Glance, name: string): Glance {
  const own = (path: string) => path.startsWith(`brains/${name}/`);
  const brains = glance.brains.filter((b) => b.name === name);
  return {
    brains,
    notes: brains[0]?.notes ?? 0,
    outside: glance.outside.filter(own),
    foundation: [],
  };
}

export function DeskTile({ size, of }: { size: TileSize; of?: string }) {
  const { open } = usePart();
  const home = useGlance();
  const counts = useCounts();
  const glance = useMemo(() => (home && of !== undefined ? aloneIn(home, of) : home), [home, of]);
  if (!glance || (of !== undefined && !glance.brains.length)) return null;
  if (glance.brains.length === 0) {
    return (
      <div className="desk-tile-first">
        <Title>Your notes live in brains, a folder for each subject.</Title>
        <div>
          <Button main onClick={() => open()}>
            Make your first one
          </Button>
        </div>
      </div>
    );
  }
  // the dial is drawn once it is known how long the notes are
  return counts && <Told size={size} glance={glance} counts={counts} of={of} />;
}

function Told({
  size,
  glance,
  counts,
  of,
}: {
  size: TileSize;
  glance: Glance;
  counts: Counts;
  /** The brain, where one stands alone. */
  of?: string;
}) {
  const { open, home } = usePart();
  const added = useNotesAdded();
  const coloured = useColoured();
  const dark = useDark();
  const now = Date.now();
  /** The brain pressed; the note pointed at, on the dial or in the list; the lost links in the list's place. */
  const [pressed, setPressed] = useState<string | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [showLost, setShowLost] = useState(false);

  const wordsIn = (path: string) => counts.notes.get(path)?.words ?? 0;
  const brains = useMemo(() => {
    const outside = new Set(glance.outside);
    return glance.brains.map(({ name, newest }) => ({
      name,
      notes: newest.map((n) => ({
        ...n,
        words: counts.notes.get(n.path)?.words ?? 0,
        outside: outside.has(n.path),
      })),
    }));
  }, [glance, counts]);
  const chosen = brains.find((b) => b.name === pressed) ?? null;
  const all = useMemo(
    () => glance.brains.flatMap((b) => b.newest).sort((a, b) => b.changed - a.changed),
    [glance],
  );
  const pointed = all.find((n) => n.path === at) ?? null;
  const shown = chosen?.notes ?? all;
  const words = shown.reduce((n, { path }) => n + wordsIn(path), 0);
  const lost = lostIn(glance, counts).filter(
    ({ path }) => of === undefined || path.startsWith(`brains/${of}/`),
  );
  const read = glance.foundation.filter((f) => f.inside && f.there);
  const left = placeIn(home.key).note;
  const lastOpen =
    left && (all.some((n) => n.path === left) || read.some((f) => f.path === left)) ? left : null;

  const choose = (name: string | null) => {
    // alone it is open already
    if (of !== undefined) return;
    setPressed(name);
    setShowLost(false);
  };
  const show = (path: string) => open(undefined, `note:${path}`);
  /** A note's name, shown as the part that knows such notes shows it: a log's session and title. */
  const named = (path: string): ReactNode => {
    const Row = added.find((a) => a.fits(path))?.Row;
    return Row ? <Row path={path} /> : nameOf(path);
  };

  const brain = of ?? chosen?.name;
  const notesIn = brain && (size === "l" ? `notes in ${brain}` : `in ${brain}`);
  const said = pointed
    ? `${nameOf(pointed.path)}, ${plural(wordsIn(pointed.path), "word")}, ${when(pointed.changed, now, true)}`
    : `${plural(shown.length, "note")}${brain ? ` in ${brain}` : ""}, ${plural(words, "word")}`;
  const middle = pointed ? (
    <>
      <strong>{named(pointed.path)}</strong>
      <span>{plural(wordsIn(pointed.path), "word")}</span>
      {size === "l" && <span>{when(pointed.changed, now, true)}</span>}
    </>
  ) : (
    <>
      <b>{shown.length.toLocaleString("en")}</b>
      <span>{notesIn ?? (shown.length === 1 ? "note" : "notes")}</span>
      {size === "l" && <span>{plural(words, "word")}</span>}
    </>
  );

  /** A note in the list; pointed at, it is lit on the dial too. */
  const row = ({ path, changed }: GlanceNote) => {
    const differs = glance.outside.includes(path) ? counts.differs.get(path) : undefined;
    return (
      <button
        key={path}
        type="button"
        className={`desk-tile-row${at === path ? " lit" : ""}`}
        {...coloured(path)}
        onPointerEnter={() => setAt(path)}
        onPointerLeave={() => setAt(null)}
        onFocus={() => setAt(path)}
        onBlur={() => setAt(null)}
        onClick={() => show(path)}
      >
        <i style={brainStyle(path.split("/")[1] ?? "", dark)} />
        <span className="name">{named(path)}</span>
        {differs && <Marks of={differs} />}
        {size === "l" && !differs && (
          <small className="words">{wordsIn(path).toLocaleString("en")}</small>
        )}
        <small>{when(changed, now)}</small>
      </button>
    );
  };
  const outside = all.filter((n) => glance.outside.includes(n.path));
  const list = chosen ? chosen.notes : outside.length ? outside : all;
  const more = !chosen && outside.length > ROWS[size] ? outside.length - ROWS[size] + 1 : 0;
  const rows = showLost ? (
    <>
      <h3 className="now">
        {plural(lost.length, "link")} that {lost.length === 1 ? "leads" : "lead"} nowhere
      </h3>
      {lost.slice(0, ROWS[size]).map(({ path, line, to }, i) => (
        <button
          // two alike may stand in one line
          key={`${path}:${line}:${to}:${i}`}
          type="button"
          className="desk-tile-row"
          {...coloured(path)}
          onClick={() => (line ? open(undefined, `line:${line}:${path}`) : show(path))}
        >
          <i style={brainStyle(path.split("/")[1] ?? "", dark)} />
          <span className="name">{named(path)}</span>
          <small className="to">{to}</small>
          {line && <small>line {line}</small>}
        </button>
      ))}
    </>
  ) : (
    <>
      <h3 className={!chosen && outside.length ? "good" : undefined}>
        {chosen
          ? `Newest in ${chosen.name}`
          : outside.length
            ? `${outside.length} changed outside`
            : "Changed last"}
      </h3>
      {list.slice(0, ROWS[size] - (more ? 1 : 0)).map(row)}
      {more > 0 && (
        <button type="button" className="desk-tile-row more" onClick={() => open()}>
          and {more} more
        </button>
      )}
    </>
  );

  const keys = (most: number) => (
    <fieldset className="desk-tile-brains" aria-label="Brains">
      {glance.brains.slice(0, most).map((b) => (
        <button
          key={b.name}
          type="button"
          className="desk-tile-brain"
          style={brainStyle(b.name, dark)}
          aria-pressed={pressed === b.name}
          onClick={() => choose(pressed === b.name ? null : b.name)}
        >
          <i />
          <span>{b.name}</span>
          <small>{b.notes}</small>
        </button>
      ))}
      {glance.brains.length > most && (
        <small className="rest">and {glance.brains.length - most} more</small>
      )}
    </fieldset>
  );

  return (
    <div className={`desk-tile ${size}`}>
      <Dial
        brains={brains}
        across={ACROSS[size]}
        chosen={pressed}
        at={at}
        dark={dark}
        names={size === "l"}
        said={said}
        onAt={setAt}
        onChoose={choose}
        onOpen={show}
      >
        {middle}
      </Dial>
      {size === "s" && of !== undefined ? (
        <div className="desk-tile-facts">
          <p>
            <b>{words.toLocaleString("en")}</b>
            {words === 1 ? "word" : "words"}
          </p>
          {outside.length > 0 && (
            <p className="good">
              <b>{outside.length}</b>changed outside
            </p>
          )}
          {all[0] && (
            <p>
              changed last<b>{named(all[0].path)}</b>
            </p>
          )}
        </div>
      ) : size === "s" ? (
        keys(glance.brains.length > BRAINS ? BRAINS - 1 : BRAINS)
      ) : (
        <div className="desk-tile-side">
          <div className="desk-tile-rows">{rows}</div>
          {size === "l" && (
            <>
              {of === undefined && keys(glance.brains.length)}
              {lastOpen && (
                <button type="button" className="desk-tile-last" onClick={() => open()}>
                  <span className="desk-tile-said">Last opened</span>
                  <b>{named(lastOpen)}</b>
                  <u>Continue</u>
                </button>
              )}
              <div className="desk-tile-foot">
                {read[0] && (
                  <button
                    type="button"
                    className="desk-tile-fact"
                    onClick={() => show(read[0]?.path ?? "")}
                  >
                    Always read{" "}
                    <b>
                      {plural(read.length, "file")},{" "}
                      {plural(
                        read.reduce((n, f) => n + (f.words ?? 0), 0),
                        "word",
                      )}
                    </b>
                  </button>
                )}
                {lost.length > 0 && (
                  <button
                    type="button"
                    className="desk-tile-fact now"
                    aria-pressed={showLost}
                    onClick={() => {
                      setPressed(null);
                      setShowLost(!showLost);
                    }}
                  >
                    {plural(lost.length, "link")} that {lost.length === 1 ? "leads" : "lead"}{" "}
                    nowhere
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The Desk's count at its tab: the notes that changed outside since they were looked at. */
export function DeskBadge() {
  const changed = useGlance()?.outside.length;
  return changed ? <Count key={changed}>{changed}</Count> : null;
}

/** How the Desk stands, in a few words. */
export function DeskNow() {
  const glance = useGlance();
  if (!glance) return null;
  const changed = glance.outside.length;
  return changed ? `${plural(changed, "note")} changed outside` : plural(glance.notes, "note");
}
