import {
  type BrainModule,
  Button,
  Field,
  type Module,
  Panel,
  Pill,
  REFUSED,
  type Refusal,
  type RoomModule,
} from "@myux/kit";
import { Fragment, type ReactNode, useCallback, useEffect, useState } from "react";
import type { Choices } from "../../../shared/bridge";
import { APART_LINE, GITHUB, GITHUB_LINE, GITHUB_LIST } from "../../../shared/github";
import { relativeImport } from "../../../shared/links";
import { SKILLS, SKILLS_LINE } from "../../../shared/skills";
import "./modules.css";
import type { Part } from "../plug/cards";
import { Quiet } from "../plug/PartFrame";
import {
  type RoomStanding,
  roomStanding,
  type SkillsStanding,
  type Standing,
  skillsStanding,
  standingOf,
  unwriteModule,
  writeModule,
  writeRoom,
  writeSkillsRoom,
} from "./adding";

// THE MODULES PAGE: one list of what this MY.UX holds — what is built in, what may be added to
// the Desk or with a tab of its own, what does not fit and why — and beside it the one chosen. A module says what it is,
// what it adds to the home, and how it is used, before "+ Add to home" writes anything. What is
// switched off or added is kept in my.ux.json, and travels with the home.

type Fitting = Extract<Part, { fits: true }>;
type Done = { ok: true } | { ok: false; reason: Refusal };
type Pressed = {
  onSwitch: (id: string, on: boolean) => void;
  onAdded: (id: string, added: boolean) => Promise<Done>;
  /** Opens a note where notes are shown; absent while no part that shows notes is on. */
  onShow?: (path: string) => void;
  /** Opens a part's own page. */
  onOpen: (id: string) => void;
};

const line = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const sign = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={d} {...line} />
  </svg>
);
const FOLDER = sign(
  "M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z",
);
const NOTE = sign("M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6");
const APART = sign("M5 5v14M19 5v14M9 12h6M9 12l2-2M9 12l2 2M15 12l-2-2M15 12l-2 2");
const READ = sign("M4.5 12a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0");

export function Modules({
  parts,
  choices,
  first,
  at,
  ...pressed
}: {
  parts: Part[];
  choices: Choices;
  /** The one it opens at; else the first not added yet. */
  first?: string;
  /** When that one was asked for: the bar's menu asks for another while the page is open. */
  at?: number;
} & Pressed) {
  const fitting = parts.filter((p): p is Fitting => p.fits);
  const builtIn = fitting.filter((p) => !p.definition.module);
  const offered = fitting.filter((p) => p.definition.module);
  const others = parts.filter((p) => !p.fits);
  const isOn = (p: Fitting) =>
    p.definition.module ? choices.added.includes(p.card.id) : !choices.off.includes(p.card.id);
  const [chosen, setChosen] = useState(
    () => first ?? (offered.find((p) => !isOn(p)) ?? offered[0] ?? builtIn[0])?.card.id,
  );
  const [asked, setAsked] = useState(at);
  if (at !== undefined && at !== asked) {
    setAsked(at);
    if (first) setChosen(first);
  }
  const open = fitting.find((p) => p.card.id === chosen);

  const row = (p: Fitting) => (
    <li key={p.card.id} data-part={p.card.id}>
      <button
        type="button"
        className="shell-module"
        aria-pressed={p === open}
        onClick={() => setChosen(p.card.id)}
      >
        <span className="shell-module-sign">{p.definition.icon ?? p.card.name.slice(0, 1)}</span>
        <span className="shell-module-name">
          <b className="shell-module-title">{p.card.name}</b>
          <small className="shell-module-line">{p.definition.module?.what ?? p.card.what}</small>
        </span>
        {isOn(p) && (
          <span className="shell-module-on">
            <span className="mx-quiet">{p.definition.module ? "added" : "on"}</span>
          </span>
        )}
      </button>
    </li>
  );

  return (
    <div className="shell-modules">
      <Panel aria-label="Modules" className="shell-modules-list">
        <h2 className="shell-modules-title">Modules</h2>
        <h3 className="shell-modules-group">Built in</h3>
        <ul>{builtIn.map(row)}</ul>
        {[
          { group: "For the Desk", of: offered.filter((p) => !p.definition.pages.length) },
          { group: "With its own tab", of: offered.filter((p) => p.definition.pages.length) },
        ].map(
          ({ group, of }) =>
            of.length > 0 && (
              <Fragment key={group}>
                <h3 className="shell-modules-group">{group}</h3>
                <ul>{of.map(row)}</ul>
              </Fragment>
            ),
        )}
        {others.length > 0 && (
          <ul className="shell-modules-others">
            {others.map(
              (p) =>
                !p.fits && (
                  <li key={p.name}>
                    {p.name} doesn't fit: {p.why}
                  </li>
                ),
            )}
          </ul>
        )}
      </Panel>
      {open?.definition.module ? (
        <ModulePage
          key={open.card.id}
          part={open}
          module={open.definition.module}
          added={isOn(open)}
          {...pressed}
        />
      ) : (
        open && (
          <Panel aria-label={open.card.name} className="shell-module-page" order={1}>
            <Top part={open} what={open.card.what}>
              <label className="shell-switch">
                <input
                  type="checkbox"
                  aria-label={open.card.name}
                  checked={isOn(open)}
                  onChange={(e) => pressed.onSwitch(open.card.id, e.target.checked)}
                />
                {isOn(open) ? "On" : "Off"}
              </label>
            </Top>
            <p className="shell-module-stays">
              Version {open.card.version} · needs {open.card.needs.join(", ") || "nothing"} · runs
              on {open.card.runs.join(" and ")}
            </p>
          </Panel>
        )
      )}
    </div>
  );
}

function Top({ part, what, children }: { part: Fitting; what: string; children: ReactNode }) {
  return (
    <header className="shell-module-top">
      <span className="shell-module-big">{part.definition.icon ?? part.card.name.slice(0, 1)}</span>
      <div>
        <h1>{part.card.name}</h1>
        <p>{what}</p>
      </div>
      <div className="shell-module-do">{children}</div>
    </header>
  );
}

/** The module's line as it will stand in AGENTS.md: its own words, so a module that breaks here takes nothing else with it. */
function Line({ module, rules }: { module: BrainModule; rules: string }) {
  return <code>{module.line(`@${relativeImport("AGENTS.md", rules)}`)}</code>;
}

/** One thing a module adds to the home: its sign, its name, and what stands under it. */
type Adds = { sign: ReactNode; name: string; what: ReactNode };

/** A module's page: what it is, what it adds, how it is used. */
function ModuleFrame({
  part,
  module,
  added,
  refused,
  adds,
  children,
}: {
  part: Fitting;
  module: Module;
  added: boolean;
  refused: string | null;
  adds: Adds[];
  /** Its buttons. */
  children: ReactNode;
}) {
  return (
    <Panel aria-label={part.card.name} className="shell-module-page" order={1}>
      <Top part={part} what={module.what}>
        {added && <Pill tone="good">Added</Pill>}
        {children}
      </Top>
      {refused && (
        <p className="shell-module-refused" role="status">
          {refused}
        </p>
      )}
      <div className="shell-module-two">
        <section aria-label="What it adds to your home">
          <h2>{added ? "What it added to your home" : "What it adds to your home"}</h2>
          <ul className="shell-module-adds">
            {adds.map(({ sign, name, what }) => (
              <li key={name}>
                <span>{sign}</span>
                <div>
                  <b>{name}</b>
                  {what}
                </div>
              </li>
            ))}
          </ul>
        </section>
        {module.Picture && (
          <div className="shell-module-picture" aria-hidden="true" inert>
            <Quiet>
              <module.Picture />
            </Quiet>
          </div>
        )}
      </div>
      {module.guide.length > 0 ? (
        <section aria-label="How it works">
          <h2>How it works</h2>
          <ol className="shell-module-guide">
            {module.guide.map((step, i) => (
              <li key={step.title}>
                <i>{i + 1}</i>
                <b className="shell-module-step">{step.title}</b>
                <p className="shell-module-said">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="shell-module-stays">{module.stays}</p>
        </section>
      ) : (
        <p className="shell-module-stays">{module.stays}</p>
      )}
    </Panel>
  );
}

/** What a press on a module's page does: one at a time, what refused it said, and the home looked at again after. */
function useActing(id: string, onAdded: Pressed["onAdded"], look: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const act = async (what: () => Promise<Done>, to: boolean) => {
    setBusy(true);
    setRefused(null);
    try {
      const wrote = await what();
      const r = wrote.ok ? await onAdded(id, to) : wrote;
      if (!r.ok) setRefused(REFUSED[r.reason]);
      await look();
    } catch {
      setRefused(REFUSED.computer);
    } finally {
      setBusy(false);
    }
  };
  return { busy, refused, setRefused, act };
}

type PageOf<M> = { part: Fitting; module: M; added: boolean } & Pressed;

function ModulePage({ module, ...page }: PageOf<Module>) {
  if (!module.room) return <BrainPage module={module} {...page} />;
  return module.room === "github" ? (
    <RoomPage module={module} {...page} />
  ) : (
    <SkillsPage module={module} {...page} />
  );
}

/** A module that brings a brain with its rules; added to the home, and taken out. */
function BrainPage({ part, module, added: chosen, onAdded, onShow }: PageOf<BrainModule>) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [brain, setBrain] = useState(module.brain);
  const look = useCallback(() => standingOf(module).then(setStanding), [module]);
  useEffect(() => void look(), [look]);
  const { busy, refused, setRefused, act } = useActing(part.card.id, onAdded, look);
  if (!standing) return <Panel className="shell-module-page" order={1} />;

  const there = standing.rules;
  // its brain deleted, there is nothing of it left in the home: it is offered anew
  const added = chosen && there !== null;
  const rules = there ?? `brains/${brain.trim() || module.brain}/${module.rules.name}`;
  const holder = rules.split("/")[1] ?? "";

  return (
    <ModuleFrame
      part={part}
      module={module}
      added={added}
      refused={refused}
      adds={[
        {
          sign: FOLDER,
          name: module.brainFor,
          what: there ? (
            <small>{added ? holder : `${holder}, already there`}</small>
          ) : (
            <Field
              aria-label="The brain's name"
              value={brain}
              onChange={(e) => {
                setBrain(e.target.value);
                setRefused(null);
              }}
            />
          ),
        },
        {
          sign: NOTE,
          name: module.rules.name,
          what: <small>{there && !added ? "already there" : module.rules.what}</small>,
        },
        {
          sign: READ,
          name: "One line in AGENTS.md",
          what: (
            <>
              <small>
                {standing.line && !added ? "already there" : "so any AI knows these rules"}
              </small>
              <Quiet>
                <Line module={module} rules={rules} />
              </Quiet>
            </>
          ),
        },
      ]}
    >
      {added ? (
        <>
          <Button
            disabled={busy}
            onClick={() => void act(() => unwriteModule(module, part.card.name), false)}
          >
            Remove
          </Button>
          {there && onShow && (
            <Button main onClick={() => onShow(there)}>
              Open in the Desk
            </Button>
          )}
        </>
      ) : (
        <Button
          main
          disabled={busy || !(there || brain.trim())}
          onClick={() => void act(() => writeModule(module, part.card.name, brain.trim()), true)}
        >
          + Add to home
        </Button>
      )}
    </ModuleFrame>
  );
}

/** What stands under one thing a room is made of: whether it is there, or what it is for. */
const saidOf = (added: boolean) => (there: boolean | null, what: string) => (
  <small>{added && !there ? "missing" : there && !added ? "already there" : what}</small>
);

/** The buttons of a module with a room: made, and what is missing of it made again; taken out, all of it stays. */
function RoomButtons({
  added,
  whole,
  busy,
  make,
  takeOut,
  open,
}: {
  added: boolean;
  whole: boolean;
  busy: boolean;
  make: () => void;
  takeOut: () => void;
  open: () => void;
}) {
  if (!added)
    return (
      <Button main disabled={busy} onClick={make}>
        + Add to home
      </Button>
    );
  return (
    <>
      <Button disabled={busy} onClick={takeOut}>
        Remove
      </Button>
      {!whole && (
        <Button main disabled={busy} onClick={make}>
          Add what's missing
        </Button>
      )}
      <Button main={whole} onClick={open}>
        Open
      </Button>
    </>
  );
}
const NOTHING_WRITTEN = () => Promise.resolve({ ok: true } as const);

/** A module that needs the skills' room. */
function SkillsPage({ part, module, added, onAdded, onOpen }: PageOf<RoomModule>) {
  const [room, setRoom] = useState<SkillsStanding | null>(null);
  const look = useCallback(() => skillsStanding().then(setRoom), []);
  useEffect(() => void look(), [look]);
  const { busy, refused, act } = useActing(part.card.id, onAdded, look);
  if (!room) return <Panel className="shell-module-page" order={1} />;
  const said = saidOf(added);
  return (
    <ModuleFrame
      part={part}
      module={module}
      added={added}
      refused={refused}
      adds={[
        {
          sign: FOLDER,
          name: "A folder for your skills",
          what: (
            <>
              {said(room.folder, "one folder per skill")}
              <code>{SKILLS}/</code>
            </>
          ),
        },
        {
          sign: READ,
          name: "One line in AGENTS.md",
          what: (
            <>
              {said(room.told, "so any AI knows where they are")}
              <code>{SKILLS_LINE}</code>
            </>
          ),
        },
      ]}
    >
      <RoomButtons
        added={added}
        whole={room.folder && room.told}
        busy={busy}
        make={() => void act(() => writeSkillsRoom(part.card.name), true)}
        takeOut={() => void act(NOTHING_WRITTEN, false)}
        open={() => onOpen(part.card.id)}
      />
    </ModuleFrame>
  );
}

/** A module that needs the repositories' room: the engine makes it, and only what is missing of it. Taken out, all of it stays. */
function RoomPage({ part, module, added, onAdded, onOpen }: PageOf<RoomModule>) {
  const [room, setRoom] = useState<RoomStanding | null>(null);
  const look = useCallback(() => roomStanding().then(setRoom), []);
  useEffect(() => void look(), [look]);
  const { busy, refused, act } = useActing(part.card.id, onAdded, look);
  if (!room) return <Panel className="shell-module-page" order={1} />;

  // a home copied without its empty folder, or in git only since: what is missing is said, and made
  const whole = room.folder && room.list && room.told && room.apart !== false;
  const said = saidOf(added);
  const adds: Adds[] = [
    {
      sign: FOLDER,
      name: "A folder for your repositories",
      what: (
        <>
          {said(room.folder, "one folder per repository, each with its own git history")}
          <code>{GITHUB}/</code>
        </>
      ),
    },
    {
      sign: NOTE,
      name: "The list of your repositories",
      what: (
        <>
          {said(
            room.list,
            "it goes wherever your home goes, and your repositories can be downloaded again from it",
          )}
          <code>{GITHUB_LIST}</code>
        </>
      ),
    },
    {
      sign: READ,
      name: "One line in AGENTS.md",
      what: (
        <>
          {said(room.told, "so any AI knows that each repository has its own git")}
          <code>{GITHUB_LINE}</code>
        </>
      ),
    },
  ];
  // only a home that is in git has something to leave out
  if (room.apart !== null)
    adds.push({
      sign: APART,
      name: "One line in .gitignore",
      what: (
        <>
          {said(room.apart, "so your home's git leaves the repositories alone")}
          <code>{APART_LINE}</code>
        </>
      ),
    });

  return (
    <ModuleFrame part={part} module={module} added={added} refused={refused} adds={adds}>
      <RoomButtons
        added={added}
        whole={whole}
        busy={busy}
        make={() => void act(() => writeRoom(part.card.name), true)}
        takeOut={() => void act(NOTHING_WRITTEN, false)}
        open={() => onOpen(part.card.id)}
      />
    </ModuleFrame>
  );
}
