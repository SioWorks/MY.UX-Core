import { AI_REFUSED, Button, SKILL_FILE, useAsked, useModel, usePart } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { AgainButton, useAgain } from "./Again";
import {
  connectorsOf,
  findSkill,
  type Known,
  kindOf,
  newIn,
  type Shown,
  sentences,
  setOf,
  shownAt,
  useToolbox,
} from "./box";
import { lookFor, useFinder } from "./find";
import { hasInside, Inside, Kinds, List, onArrow } from "./Layers";
import { Pours } from "./Pours";
import { Reader } from "./Reader";
import type { Part } from "./read";
import { Sign } from "./signs";
import { useWaits } from "./waits";

// THE PAGE: the layers, from a kind down to the words, and on top a sentence to try: the
// person's own AI says which skill it would open, and that one is looked at.

/** What is looked at, and what of it is read. */
type At = { shown: Shown; part: Part | null };
const FIRST: At = { shown: { of: "kind", kind: "skills" }, part: null };

/** What was looked at last, kept while other pages are. */
let last: { home: string; at: At } | null = null;

/** What is there still: one taken away while it was looked at makes way for its kind. */
function still(box: Known, at: At): At {
  const { shown } = at;
  const isThere =
    shown.of === "skill"
      ? findSkill(box, shown.set, shown.name)
      : shown.of === "plugin"
        ? setOf(box, shown.id)
        : shown.of === "rule"
          ? box.rules.some((f) => f.path === shown.path)
          : shown.of === "connector"
            ? connectorsOf(box).some(({ its }) =>
                its.some((c) => c.from === shown.from && c.name === shown.name),
              )
            : shown.of === "waiting"
              ? box.wanted.some((w) => w.link === shown.link)
              : shown.of === "news"
                ? newIn(box).some((s) => s.held?.box === shown.box)
                : true;
  return isThere ? at : { shown: { of: "kind", kind: kindOf(shown) }, part: null };
}

/** The sentence. What is typed is kept in here, so that a key pressed draws this field anew and not the whole page. */
function Say({
  box,
  asking,
  no,
  late,
  news,
  onAsk,
  onTyped,
}: {
  box: Known;
  asking: boolean;
  no: string | null;
  late: string | null;
  /** What changed outside, said while nothing is typed. */
  news: string | null;
  onAsk: (words: string) => void;
  onTyped: () => void;
}) {
  const model = useModel("skill");
  const [sentence, setSentence] = useState("");
  const said = late ?? (sentence ? null : news);
  return (
    <form
      className="toolbox-say"
      onSubmit={(e) => {
        e.preventDefault();
        onAsk(sentence);
      }}
    >
      <Sign of="go" size={21} />
      <input
        type="text"
        spellCheck={false}
        aria-label="What would you say?"
        placeholder="What would you say?"
        value={sentence}
        onChange={(e) => {
          setSentence(e.target.value);
          onTyped();
        }}
      />
      {no ? (
        <small role="status" className="toolbox-no">
          {no}
        </small>
      ) : said ? (
        <small role="status" className="toolbox-news">
          {said}
        </small>
      ) : (
        !sentence &&
        sentences(box).map((words) => (
          <button
            key={words}
            type="button"
            className="toolbox-try"
            disabled={asking}
            onClick={() => {
              setSentence(words);
              onAsk(words);
            }}
          >
            {words}
          </button>
        ))
      )}
      {sentence && (
        <Button
          main
          type="submit"
          disabled={asking || !sentence.trim()}
          title={
            model
              ? `${model.aiName}, ${model.name}, gets the sentence and the line of every skill`
              : undefined
          }
        >
          {asking ? "Asking…" : "Which one opens?"}
        </Button>
      )}
    </form>
  );
}

export function ToolboxPage() {
  const { box, again } = useToolbox();
  const news = useAgain();
  const { home, ai } = usePart();
  const model = useModel("skill");
  const [wanted, setWanted] = useState<At>(last?.home === home.key ? last.at : FIRST);
  /** The sentence tried last opens nothing. */
  const [none, setNone] = useState(false);
  const [asking, setAsking] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  /** What the sentence opens, said beside it where the person went on to something else before the answer came. */
  const [late, setLate] = useState<string | null>(null);
  /** What is looked at now, for an answer to know that. */
  const here = useRef(wanted);
  here.current = wanted;
  const go = (at: At) => {
    setWanted(at);
    setNone(false);
    setNo(null);
    setLate(null);
    last = { home: home.key, at };
  };
  const show = (shown: Shown) => go({ shown, part: null });
  // taken from GitHub, the first of its skills is shown, else the whole of it
  const finder = useFinder((id) => setTaken(id), wanted.shown.of === "add");
  const [taken, setTaken] = useState<string | null>(null);
  const isIn = taken !== null && Boolean(box && setOf(box, taken));
  // once it is there, and once only
  useEffect(() => {
    if (!isIn || !box || !taken) return;
    const [first] = setOf(box, taken)?.skills ?? [];
    setTaken(null);
    show(
      first && kindOf(wanted.shown) === "skills"
        ? { of: "skill", set: taken, name: first.name }
        : { of: "plugin", id: taken },
    );
  }, [isIn]);
  // one on the list, or what is new in one that is held, is fetched to be looked at once it is shown
  const wants = box && lookFor(box, wanted.shown);
  useEffect(() => {
    const { looking } = finder;
    if (wants && (looking.state === "no" || looking.state === "none" || looking.key !== wants.key))
      void finder.lookAt(wants.wanted, wants.key);
  }, [wanted, wants?.key]);
  // whether something is new on GitHub is asked when the page is opened, and once in a while
  const { skills } = usePart();
  const waits = useWaits();
  useEffect(() => {
    void skills?.news().then((r) => {
      // one that could not be asked for keeps nobody from what is new in the others
      if (r.ok && !r.value) return;
      again();
      waits.again();
    });
  }, [skills]);
  // asked for by the menu at the tab or on the deck
  const asked = useAsked();
  const reached = useRef<number | null>(null);
  useEffect(() => {
    if (!asked || reached.current === asked.at) return;
    reached.current = asked.at;
    const shown = shownAt(asked.place);
    if (shown) {
      const at = { shown, part: null };
      setWanted(at);
      setNone(false);
      last = { home: home.key, at };
    }
  }, [asked, home.key]);
  if (!box) return null;

  const ask = async (words: string) => {
    if (!ai || !words.trim() || asking) return;
    if (!model) return ai.setUp();
    setAsking(true);
    setNo(null);
    setLate(null);
    const from = here.current;
    const r = await ai.opens(words);
    setAsking(false);
    if (!r.ok) return setNo(AI_REFUSED[r.why](r.ai ?? model.aiName));
    if (here.current !== from)
      return setLate(
        r.value ? `The AI would open ${r.value.name}.` : "The AI wouldn't open any skill.",
      );
    show(r.value ? { of: "skill", ...r.value } : { of: "kind", kind: "skills" });
    setNone(r.value === null);
  };
  const { shown, part: chosen } = still(box, wanted);
  const found = shown.of === "skill" ? findSkill(box, shown.set, shown.name) : null;
  // of a skill its text is read first
  const part: Part | null =
    chosen ?? (found && { of: "file", file: `${found.skill.at}/${SKILL_FILE}` });
  const isDeep = hasInside(box, shown, found, finder);
  const kind = kindOf(shown);
  const onPart = (to: Part) => go({ shown, part: to });
  return (
    <div className="toolbox-page">
      <div className="toolbox-top">
        <Say
          box={box}
          asking={asking}
          no={no}
          late={late}
          news={news.said}
          onAsk={(words) => void ask(words)}
          onTyped={() => {
            setNo(null);
            setLate(null);
          }}
        />
        <AgainButton busy={news.busy} onPress={() => void news.look()} />
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the arrows of whichever row has the keys */}
      <div
        className="toolbox-ground"
        data-kind={kind}
        data-deep={isDeep || undefined}
        data-asking={asking || undefined}
        onKeyDown={onArrow}
      >
        <Pours />
        <Kinds box={box} kind={kind} onShow={show} />
        <List box={box} shown={shown} finder={finder} onShow={show} />
        {isDeep && (
          <Inside
            box={box}
            shown={shown}
            found={found}
            finder={finder}
            part={part}
            onPart={onPart}
            onShow={show}
          />
        )}
        <article className="toolbox-layer toolbox-read" aria-label="Read">
          <Reader
            box={box}
            shown={shown}
            part={part}
            found={found}
            finder={finder}
            none={none}
            onShow={show}
            onPart={onPart}
            onMade={(folder) => {
              again();
              show({ of: "skill", set: null, name: folder });
            }}
          />
        </article>
      </div>
    </div>
  );
}
