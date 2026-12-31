import {
  Button,
  isOffAt,
  LOOKED,
  markdown,
  Segments,
  SKILL_FILE,
  type SkillSet,
  usePart,
} from "@myux/kit";
import { type ReactNode, useMemo, useState } from "react";
import {
  connectorsOf,
  type Found,
  figure,
  isKnown,
  type Known,
  type Shown,
  setOf,
  shelvesOf,
} from "./box";
import { AskAi, askOf, BringHome, MakeMine, Says } from "./care";
import { Before } from "./Finding";
import { type Finder, lookedOf } from "./find";
import { noteOf } from "./Layers";
import { New } from "./New";
import { NewsFileRead, TakeOrStay } from "./News";
import { abilityName, type Part, type Read, useAbilities, useReading } from "./read";
import { PartSwitch, SetSwitch, SkillSwitch, shortcutsOf } from "./Switch";
import { Sign, type SignOf } from "./signs";
import { ThrowOut } from "./ThrowOut";
import { connectorWords, pluginWords, runsWords, startOf } from "./Words";

// THE LAST LAYER: the words themselves. A file as it reads or as it is written, one thing a connector can
// do, what a plugin runs by itself; and where nothing of that is chosen, what is looked at said in a few
// sentences. Whatever a file holds is shown as text: nothing in it is run, and nothing followed.

function Head({ sign, children, end }: { sign?: SignOf; children: ReactNode; end?: ReactNode }) {
  return (
    <header className="toolbox-read-head">
      {sign && <Sign of={sign} size={18} />}
      <h2 className="toolbox-read-name">{children}</h2>
      {end}
    </header>
  );
}

const Said = ({ words }: { words: ReactNode[] }) =>
  words.map((said, i) => (
    // sentences, in the one order they have
    <p key={i}>{said}</p>
  ));

/** What stands at the front of a text, for programs: between two lines of strokes. */
const FRONT = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;

type How = "reads" | "written";
/** How a text was read last, kept while the window lives. */
let lastHow: How = "reads";

function FileRead({
  name,
  read,
  line,
  end,
  foot,
}: {
  name: string;
  read: Read["at"] | null;
  /** A skill's line, over its text. */
  line?: string;
  end?: ReactNode;
  foot?: ReactNode;
}) {
  const [how, setHow] = useState<How>(lastHow);
  const isNote = /\.md$/i.test(name);
  const text = read && "text" in read ? read.text : null;
  const isDrawn = isNote && how === "reads";
  const drawn = useMemo(
    () => (text === null || !isDrawn ? null : markdown(text.replace(FRONT, ""))),
    [text, isDrawn],
  );
  return (
    <>
      <Head
        sign="file"
        end={
          <>
            {isNote && text !== null && (
              <Segments
                label="How it is shown"
                options={[
                  { value: "reads", name: "Read" },
                  { value: "written", name: "Source" },
                ]}
                value={how}
                onChange={(to) => {
                  lastHow = to;
                  setHow(to);
                }}
              />
            )}
            {end}
          </>
        }
      >
        {name.split("/").pop()}
        {name.includes("/") && <small>{name.slice(0, name.lastIndexOf("/"))}</small>}
      </Head>
      <div key={name} className="toolbox-scroll toolbox-words">
        {read && "no" in read && <p className="toolbox-no">{read.no}</p>}
        {line && isDrawn && <div className="toolbox-line mx-md">{markdown(line)}</div>}
        {drawn && <div className="mx-md">{drawn}</div>}
        {text !== null && !isDrawn && <pre className="toolbox-source">{text}</pre>}
        {read && "cut" in read && read.cut > 0 && (
          <p className="toolbox-cut">and {figure(read.cut)} more letters</p>
        )}
      </div>
      {foot}
    </>
  );
}

const FAULT: Record<NonNullable<NonNullable<Found["own"]>["fault"]>, string> = {
  "no-line": "It has no line that says when to use it, so no AI would ever open it.",
  name: "The name at the top has to be the same as the folder's, in small letters and numbers, with hyphens between them.",
  unread: `Its ${SKILL_FILE} can't be read.`,
};

/** The way to where the things of a Claude account are switched. */
function InClaude() {
  const { skills } = usePart();
  return (
    <Button className="toolbox-lock" onClick={() => void skills?.account()}>
      <Sign of="lock" size={15} />
      switched in Claude
      <Sign of="go" size={14} />
    </Button>
  );
}
const SetDo = ({ set, box }: { set: SkillSet; box: Known }) =>
  set.where === "account" ? <InClaude /> : <SetSwitch set={set} box={box} words />;

/** What a skill costs, how often it was opened, and its switch. */
function SkillFoot({
  box,
  found,
  more,
  onMade,
}: {
  box: Known;
  found: Found;
  more?: ReactNode;
  /** One became the person's own: it is shown. */
  onMade?: (folder: string) => void;
}) {
  const { skill, own, set } = found;
  return (
    <footer className="toolbox-foot">
      {own?.fault && <p className="toolbox-fault">{FAULT[own.fault]}</p>}
      <span>
        <b>{figure(skill.lineWords)}</b> words at every start
      </span>
      <span>
        <b>{figure(skill.words)}</b> when it's opened
      </span>
      {skill.opened !== null && (
        <span>
          {skill.opened === 0
            ? "not opened yet"
            : skill.opened === 1
              ? "opened once"
              : `opened ${figure(skill.opened)} times`}
        </span>
      )}
      {own &&
        shortcutsOf(own).map((at) => (
          <span key={at}>
            shortcut at <code>{at}</code>
          </span>
        ))}
      <span className="toolbox-foot-end">
        {more}
        {set?.held && <AskAi box={box} line={askOf.held(set)} />}
        {set?.held && onMade && (
          <MakeMine key={`${set.id}:${skill.at}`} set={set} part={skill.at} onMade={onMade} />
        )}
        {set?.loose && onMade && (
          <BringHome key={skill.at} set={set} folder={skill.at} onMade={onMade} />
        )}
        {own && <SkillSwitch skill={own} box={box} words />}
        {set?.held ? (
          <PartSwitch set={set} part={skill.at} name={skill.name} on={!isOffAt(skill.at)} words />
        ) : (
          set && set.id !== LOOKED && !set.loose && <SetDo set={set} box={box} />
        )}
      </span>
    </footer>
  );
}

function OpenIn({ path }: { path: string }) {
  const { showNote } = usePart();
  if (!showNote) return null;
  return <Button onClick={() => showNote.open(path)}>Open in the {showNote.where}</Button>;
}

/** A file of what came together; a skill's text with what the skill costs. */
function SetFile({
  box,
  set,
  file,
  read,
  onShow,
  onMade,
}: {
  box: Known;
  set: SkillSet;
  file: string;
  read: Read["at"] | null;
  onShow?: (shown: Shown) => void;
  onMade?: (folder: string) => void;
}) {
  const skill = set.skills.find((s) => file === `${s.at}/${SKILL_FILE}`);
  const line = skill?.line ?? [...set.commands, ...set.helpers].find((b) => b.file === file)?.line;
  const shown = skill && onShow && skill.beside.length > 0;
  return (
    <FileRead
      name={set.held ? `borrowed/${set.held.box}/${file}` : file}
      read={read}
      line={line}
      foot={
        skill && (
          <SkillFoot
            box={box}
            found={{ skill, set, own: null, on: set.enabled }}
            onMade={onMade}
            more={
              shown && (
                <Button onClick={() => onShow({ of: "skill", set: set.id, name: skill.name })}>
                  {skill.beside.length === 1
                    ? "1 file next to it"
                    : `${figure(skill.beside.length)} files next to it`}
                </Button>
              )
            }
          />
        )
      }
    />
  );
}

/** The signs in the rows, those that stand there now and no other. */
function Legend({ box }: { box: Known }) {
  const { skills, connectors } = startOf(box);
  const isOff = shelvesOf(box).some((s) => s.skills.some((k) => !isKnown(s, k)));
  const isOpened = skills.some((s) => s.opened);
  const has = (state: string) => connectors.some((c) => c.state === state);
  const signs: [boolean, ReactNode, string][] = [
    [
      skills.length > 0,
      <i key="k" className="toolbox-key" />,
      isOpened ? "a skill, not opened yet" : "a skill",
    ],
    [isOpened, <i key="k" className="toolbox-key" data-opened="" />, "opened at least once"],
    [isOff, <i key="k" className="toolbox-key" data-off="" />, "switched off"],
    [has("ready"), <i key="c" className="toolbox-cap" data-state="ready" />, "a connector, set up"],
    [has("missing"), <i key="c" className="toolbox-cap" data-state="missing" />, "not set up yet"],
    [has("unknown"), <i key="c" className="toolbox-cap" data-state="unknown" />, "unknown"],
  ];
  return (
    <ul className="toolbox-legend">
      {signs.map(
        ([isThere, sign, name]) =>
          isThere && (
            <li key={name} className="toolbox-legend-one">
              {sign}
              {name}
            </li>
          ),
      )}
    </ul>
  );
}

/** Nothing pressed yet but a kind: the whole, before a word was said. */
function Start({ box }: { box: Known }) {
  const { rules, lines, texts, said } = startOf(box);
  return (
    <div className="toolbox-scroll toolbox-words toolbox-start">
      <h2 className="toolbox-words-name">Before your first word</h2>
      <p className="toolbox-figure">
        {figure(rules + lines + texts)}
        <small>words are read</small>
      </p>
      <div className="toolbox-share" aria-hidden="true">
        {rules > 0 && <i data-kind="rules" style={{ flexGrow: rules }} />}
        {lines > 0 && <i data-kind="skills" style={{ flexGrow: lines }} />}
        {texts > 0 && <i data-kind="plugins" style={{ flexGrow: texts }} />}
      </div>
      <Said words={said} />
      <Legend box={box} />
    </div>
  );
}

function AbilityRead({ connector, name }: { connector: string; name: string }) {
  const one = useAbilities(connector).find((a) => a.name === name);
  if (!one) return null;
  return (
    <>
      <Head sign={one.looks === null ? "connector" : one.looks ? "eye" : "pen"}>
        {abilityName(one.name)}
      </Head>
      <div className="toolbox-scroll toolbox-words">
        {one.looks !== null && (
          <p>
            <b>{one.looks ? "It only reads." : "It changes something."}</b>
          </p>
        )}
        {one.line && <div className="mx-md">{markdown(one.line)}</div>}
      </div>
    </>
  );
}

function RunsRead({ set, onPart }: { set: SkillSet; onPart: (part: Part) => void }) {
  return (
    <>
      <Head sign="run">Runs by itself, without being asked</Head>
      <div className="toolbox-scroll toolbox-words">
        {runsWords(set.runs).map(({ when, its }) => (
          <section key={when} aria-label={when}>
            <h3 className="toolbox-run-when">{when}</h3>
            <ul className="toolbox-run-list">
              {its.map(({ calls, file, times }) => (
                <li key={calls}>
                  {file ? (
                    <button
                      type="button"
                      className="toolbox-run"
                      onClick={() => onPart({ of: "file", file })}
                    >
                      <Sign of="program" size={16} />
                      <code>{file.split("/").pop()}</code>
                      {times > 1 && <small>{times} times</small>}
                      <span className="toolbox-run-read">read it</span>
                    </button>
                  ) : (
                    <span className="toolbox-run">
                      <Sign of="program" size={16} />
                      <code>{calls}</code>
                      {times > 1 && <small>{times} times</small>}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export function Reader({
  box,
  shown,
  part,
  found,
  finder,
  none,
  onShow,
  onPart,
  onMade,
}: {
  box: Known;
  shown: Shown;
  part: Part | null;
  found: Found | null;
  finder: Finder;
  /** A sentence was tried, and it opens nothing. */
  none: boolean;
  onShow: (shown: Shown) => void;
  onPart: (part: Part) => void;
  onMade: (folder: string) => void;
}) {
  const looked = lookedOf(box, finder, shown);
  const from =
    shown.of === "skill" ? shown.set : shown.of === "plugin" ? shown.id : looked ? LOOKED : null;
  const rule = shown.of === "rule" ? box.rules.find((f) => f.path === shown.path) : undefined;
  const read = useReading(
    box,
    from,
    rule ? (rule.inside ? { of: "note", path: rule.path } : null) : part,
    looked ? `${looked.commit}:${looked.path}` : "",
  );
  const { skills } = usePart();
  const name = shown.of === "connector" ? shown.name : null;
  const abilities = useAbilities(name);

  if (none)
    return (
      <div className="toolbox-words">
        <h2 className="toolbox-words-name">None</h2>
        <p>The AI only goes by your rules.</p>
      </div>
    );
  if (rule)
    return (
      <FileRead name={rule.path} read={read} end={rule.inside && <OpenIn path={rule.path} />} />
    );
  if (part?.of === "note")
    return <FileRead name={part.path} read={read} end={<OpenIn path={part.path} />} />;
  switch (shown.of) {
    case "new":
      return (
        <div className="toolbox-scroll toolbox-words">
          <New onMade={onMade} onClose={() => onShow({ of: "kind", kind: "skills" })} />
        </div>
      );
    case "skill": {
      if (!found || part?.of !== "file") return null;
      if (found.set)
        return <SetFile box={box} set={found.set} file={part.file} read={read} onMade={onMade} />;
      const isText = part.file === `${found.skill.at}/${SKILL_FILE}`;
      const path = `skills/${part.file}`;
      return (
        <FileRead
          name={path}
          read={read}
          line={isText ? found.skill.line : undefined}
          end={/\.md$/i.test(path) && <OpenIn path={path} />}
          foot={isText && <SkillFoot box={box} found={found} />}
        />
      );
    }
    case "connector": {
      const its = connectorsOf(box)
        .flatMap((g) => g.its)
        .find((c) => c.from === shown.from && c.name === shown.name);
      if (!its) return null;
      if (part?.of === "ability") return <AbilityRead connector={its.name} name={part.name} />;
      return (
        <>
          <Head sign="connector">{its.name}</Head>
          <div className="toolbox-scroll toolbox-words">
            <Said words={connectorWords(box, its, its.from === "account" ? abilities : [])} />
            {its.from === "account" && <InClaude />}
          </div>
        </>
      );
    }
    case "plugin": {
      const set = setOf(box, shown.id);
      if (!set) return null;
      if (part?.of === "runs") return <RunsRead set={set} onPart={onPart} />;
      if (part?.of === "file")
        return (
          <SetFile
            box={box}
            set={set}
            file={part.file}
            read={read}
            onShow={onShow}
            onMade={onMade}
          />
        );
      return (
        <>
          <Head sign="box">{set.name}</Head>
          <div className="toolbox-scroll toolbox-words">
            <Said words={pluginWords(box, set)} />
            <SetDo set={set} box={box} />
            <Says box={box} note={noteOf(box, shown, set)} />
            {set.held && (
              <div className="toolbox-do">
                {set.held.news && (
                  <Button
                    main
                    onClick={() =>
                      onShow({ of: "news", box: set.held?.box ?? "", kind: "plugins" })
                    }
                  >
                    See what is new
                  </Button>
                )}
                <AskAi box={box} line={askOf.held(set)} />
                {set.held.from && (
                  <>
                    <Button
                      onClick={() => {
                        void finder.lookAt({ box: set.held?.box ?? "" });
                        onShow({ of: "add", kind: "plugins" });
                      }}
                    >
                      Take more of it
                    </Button>
                    <Button onClick={() => void skills?.onGitHub(set.held?.box ?? null)}>
                      On GitHub
                    </Button>
                  </>
                )}
                <ThrowOut key={set.id} set={set} />
              </div>
            )}
          </div>
        </>
      );
    }
    case "waiting":
    case "news":
    case "add": {
      const { looking } = finder;
      if (shown.of === "add" && (looking.state === "none" || (looking.state === "here" && !looked)))
        return <Start box={box} />;
      if (looking.state !== "here" || !looked)
        return (
          <div className="toolbox-words" role="status">
            {looking.state === "no" ? (
              <p className="toolbox-no">{looking.said}</p>
            ) : (
              <p>This only asks GitHub. Nothing goes into your home yet.</p>
            )}
          </div>
        );
      const { set, news } = looked;
      const held = news && box.sets.find((s) => s.held?.box === news.box);
      const foot = news && (
        <TakeOrStay
          finder={finder}
          news={news}
          held={held?.version ?? null}
          onStay={() => onShow({ of: "plugin", id: held?.id ?? "" })}
        />
      );
      if (set && part?.of === "runs") return <RunsRead set={set} onPart={onPart} />;
      if (news && part?.of === "file")
        return (
          <>
            <NewsFileRead
              file={part.file}
              state={news.commit}
              head={
                <Head sign="file">
                  {part.file.split("/").pop()}
                  <small>
                    {["borrowed", news.box, ...part.file.split("/").slice(0, -1)].join("/")}
                  </small>
                </Head>
              }
            />
            {foot}
          </>
        );
      if (set && part?.of === "file")
        return <SetFile box={box} set={set} file={part.file} read={read} />;
      const name = set?.name ?? looked.from;
      return (
        <>
          <Head
            sign="box"
            end={<Button onClick={() => void skills?.onGitHub(null)}>On GitHub</Button>}
          >
            {name}
            {set && <small>{[looked.from, set.version].filter(Boolean).join(", ")}</small>}
          </Head>
          <div className="toolbox-scroll toolbox-words">
            {/* of one that waits its judgement comes first; of one that is held what is new does */}
            {!news && <Says box={box} note={noteOf(box, shown, set)} />}
            <Before box={box} looked={looked} onPart={onPart} />
            {news && <Says box={box} note={noteOf(box, shown, set)} />}
            {(news || shown.of === "waiting") && (
              <div className="toolbox-do">
                <AskAi
                  box={box}
                  line={
                    news
                      ? askOf.news(name, news.box)
                      : askOf.wanted(shown.of === "waiting" ? shown.link : "")
                  }
                />
              </div>
            )}
          </div>
          {foot}
        </>
      );
    }
    default:
      return <Start box={box} />;
  }
}
