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

export function ToolboxPage() {
  const { box, again } = useToolbox();
  const news = useAgain();
  const { home, ai } = usePart();
  const model = useModel("skill");
  const [wanted, setWanted] = useState<At>(last?.home === home.key ? last.at : FIRST);
  const [sentence, setSentence] = useState("");
  /** The sentence tried last opens nothing. */
  const [none, setNone] = useState(false);
  const [asking, setAsking] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  const go = (at: At) => {
    setWanted(at);
    setNone(false);
    setNo(null);
    last = { home: home.key, at };
  };
  const show = (shown: Shown) => go({ shown, part: null });
  // taken from GitHub, the first of its skills is shown, else the whole of it
  const finder = useFinder((id) => setTaken(id));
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
      if (!r.ok || !r.value) return;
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
    const r = await ai.opens(words);
    setAsking(false);
    if (!r.ok) return setNo(AI_REFUSED[r.why](r.ai ?? model.aiName));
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
        <form
          className="toolbox-say"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(sentence);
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
              setNo(null);
            }}
          />
          {no && (
            <small role="status" className="toolbox-no">
              {no}
            </small>
          )}
          {!no && !sentence && news.said && (
            <small role="status" className="toolbox-news">
              {news.said}
            </small>
          )}
          {!no &&
            !sentence &&
            !news.said &&
            sentences(box).map((words) => (
              <button
                key={words}
                type="button"
                className="toolbox-try"
                disabled={asking}
                onClick={() => {
                  setSentence(words);
                  void ask(words);
                }}
              >
                {words}
              </button>
            ))}
          {sentence && (
            <Button
              main
              type="submit"
              disabled={asking || !sentence.trim()}
              title={
                model
                  ? `${model.aiName}, ${model.name}, is sent the sentence and every line`
                  : undefined
              }
            >
              {asking ? "Asking…" : "Which one opens?"}
            </Button>
          )}
        </form>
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
