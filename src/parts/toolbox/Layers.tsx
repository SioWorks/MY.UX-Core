import {
  Button,
  connectorPart,
  type FoundationFile,
  isOffAt,
  LOOKED,
  type MySkill,
  type News,
  SKILL_FILE,
  type SkillSet,
} from "@myux/kit";
import type { KeyboardEvent, ReactNode } from "react";
import {
  connectorsOf,
  type Found,
  figure,
  isBorrowed,
  isKnown,
  KINDS,
  type Kind,
  type Known,
  kindOf,
  pluginsOf,
  type Reach,
  reachOf,
  ruleName,
  type Shown,
  type State,
  setOf,
  shelvesOf,
  stateOf,
} from "./box";
import { Add, Choose, Take } from "./Finding";
import { type Finder, lookedOf } from "./find";
import { newsKind } from "./News";
import { Folder, Group, intoView, Row } from "./Rows";
import { abilityName, type Part, samePart, useAbilities, useNotesNamed } from "./read";
import { PartSwitch, SetSwitch, SkillSwitch } from "./Switch";
import { Sign, type SignOf } from "./signs";
import { startOf } from "./Words";

// THE LAYERS: from the whole to the part, each a step to the right. The four kinds; what there is
// of one; what is in one of those; and its words, which `Reader.tsx` shows. What is pressed keeps the
// colour of its kind, and the colour runs on into the next layer (`Pours.tsx`).

export const KIND: Record<Kind, { sign: SignOf; name: string }> = {
  rules: { sign: "rules", name: "Rules" },
  skills: { sign: "skill", name: "Skills" },
  connectors: { sign: "connector", name: "Connectors" },
  plugins: { sign: "box", name: "Plugins" },
};

const Key = ({ opened, off }: { opened: number | null; off?: boolean }) => (
  <i
    className="toolbox-key"
    data-opened={opened ? "" : undefined}
    data-off={off ? "" : undefined}
  />
);
const Cap = ({ state }: { state: State }) => <i className="toolbox-cap" data-state={state} />;
const STATE: Record<State, string | undefined> = {
  ready: undefined,
  missing: "not set up",
  unknown: undefined,
};

/** The first layer: what kinds there are, how many of each, and what they cost. */
export function Kinds({
  box,
  kind,
  onShow,
}: {
  box: Known;
  kind: Kind;
  onShow: (shown: Shown) => void;
}) {
  const { rules, lines, skills, connectors } = startOf(box);
  const ready = connectors.filter((c) => c.state === "ready").length;
  const missing = connectors.filter((c) => c.state === "missing").length;
  const plugins = pluginsOf(box);
  const came = plugins.reduce((n, p) => n + p.skills.length, 0);
  const said: Record<Kind, [number, string]> = {
    rules: [box.rules.length, rules ? `${figure(rules)} words, read at every start` : ""],
    skills: [skills.length, lines ? `${figure(lines)} words, one line each` : ""],
    connectors: [
      connectors.length,
      connectors.length ? `${ready} set up${missing ? `, ${missing} not` : ""}` : "",
    ],
    plugins: [plugins.length, came ? `${figure(came)} of the skills came with them` : ""],
  };
  return (
    <nav className="toolbox-kinds toolbox-layer" aria-label="Kinds">
      {KINDS.map((k) => (
        <button
          key={k}
          type="button"
          className="toolbox-kind"
          data-kind={k}
          data-now={k === kind || undefined}
          aria-current={k === kind || undefined}
          onClick={() => onShow({ of: "kind", kind: k })}
        >
          <span className="toolbox-kind-name">
            <span className="toolbox-sign">
              <Sign of={KIND[k].sign} size={19} />
            </span>
            {KIND[k].name}
          </span>
          <b className="toolbox-kind-many">{figure(said[k][0])}</b>
          <small className="toolbox-kind-said">{said[k][1]}</small>
        </button>
      ))}
    </nav>
  );
}

type ListProps = { box: Known; shown: Shown; onShow: (shown: Shown) => void };

function Rules({ box, shown, onShow }: ListProps) {
  return (
    <Group>
      {box.rules.map((f: FoundationFile) => (
        <Row
          key={f.path}
          sign={<Sign of="rules" size={16} />}
          name={ruleName(f.path)}
          end={f.words === null ? "—" : figure(f.words)}
          title={f.path}
          now={shown.of === "rule" && shown.path === f.path}
          onPress={() => onShow({ of: "rule", path: f.path })}
        />
      ))}
    </Group>
  );
}

/** The way to one more. */
const AddOne = ({ kind, onShow }: Pick<ListProps, "onShow"> & { kind: "skills" | "plugins" }) => (
  <Button onClick={() => onShow({ of: "add", kind })}>+ Add a {ONE[kind]}</Button>
);
const ONE = { skills: "skill", plugins: "plugin" };

/** What was taken from GitHub, what lies loose, then what an AI has from elsewhere. */
const Bands = ({
  add,
  borrowed,
  loose = [],
  others,
}: {
  add?: ReactNode;
  borrowed: ReactNode[];
  loose?: ReactNode[];
  others: ReactNode[];
}) => (
  <>
    {(add || borrowed.length > 0) && (
      <Group name="From GitHub" action={add}>
        {null}
      </Group>
    )}
    {borrowed}
    {loose.length > 0 && <Group name="Not in my home">{null}</Group>}
    {loose}
    {others.length > 0 && <Group name="From Claude">{null}</Group>}
    {others}
  </>
);
/** That one stays as it was taken. */
const PIN = (
  <span className="toolbox-pin" title="Kept the way you took it">
    <Sign of="pin" size={14} />
  </span>
);

/** Something is new in it. */
const NEW = <span className="toolbox-new-in">new</span>;
/** The way to what is new in one that is held. */
const NewsRow = ({
  set,
  kind,
  shown,
  onShow,
}: Omit<ListProps, "box"> & { set: SkillSet; kind: Kind }) =>
  set.held?.news ? (
    <Row
      sign={<Sign of="again" size={16} />}
      name="What's new"
      end={set.held.news.version ?? undefined}
      tone="runs"
      now={shown.of === "news" && shown.box === set.held.box}
      onPress={() => onShow({ of: "news", box: set.held?.box ?? "", kind })}
    />
  ) : null;

/** Those on the list that are not here yet. */
const Waiting = ({ box, shown, onShow }: ListProps) =>
  box.wanted.length > 0 && (
    <Group name="Waiting for me">
      {box.wanted.map(({ link, name, why }) => (
        <Row
          key={link}
          sign={<Sign of="box" size={16} />}
          name={name}
          title={why || link}
          now={shown.of === "waiting" && shown.link === link}
          onPress={() => onShow({ of: "waiting", link })}
        >
          <i className="toolbox-dot" />
        </Row>
      ))}
    </Group>
  );

function Skills({ box, shown, onShow }: ListProps) {
  const [mine, ...shelves] = shelvesOf(box).map((shelf) => {
    const set = shelf.set?.id ?? null;
    const rows = shelf.skills.map((skill) => {
      const name = shelf.set ? skill.name : (skill as MySkill).folder;
      return (
        <Row
          key={name}
          sign={<Key opened={skill.opened} off={!isKnown(shelf, skill)} />}
          name={name}
          now={shown.of === "skill" && shown.set === set && shown.name === name}
          onPress={() => onShow({ of: "skill", set, name })}
        >
          {!shelf.set && <SkillSwitch skill={skill as MySkill} box={box} />}
          {shelf.set?.held && (
            <PartSwitch set={shelf.set} part={skill.at} name={name} on={!isOffAt(skill.at)} />
          )}
        </Row>
      );
    });
    const isHeld = shelf.set !== null && isBorrowed(shelf.set);
    const drawn = !shelf.set ? (
      <Group key={shelf.id} name="In my home" action={<AddOne kind="skills" onShow={onShow} />}>
        {rows}
      </Group>
    ) : (
      rows.length > 0 && (
        <Folder
          key={shelf.id}
          id={`skills:${shelf.id}`}
          name={shelf.name}
          many={rows.length}
          // one's own stand open above them; what others brought is a press away, unless it wants a look
          begins={Boolean(shelf.set.held?.news || shelf.set.loose)}
          holds={
            (shown.of === "skill" && shown.set === set) ||
            (shown.of === "news" && shown.box === shelf.set.held?.box)
          }
          sign={isHeld && (shelf.set.held?.news ? NEW : PIN)}
        >
          <NewsRow set={shelf.set} kind="skills" shown={shown} onShow={onShow} />
          {rows}
        </Folder>
      )
    );
    return { isHeld, isLoose: shelf.set?.loose !== undefined, drawn };
  });
  return (
    <>
      {mine?.drawn}
      <Waiting box={box} shown={shown} onShow={onShow} />
      <Bands
        borrowed={shelves.filter((s) => s.isHeld && s.drawn).map((s) => s.drawn)}
        loose={shelves.filter((s) => s.isLoose && s.drawn).map((s) => s.drawn)}
        others={shelves.filter((s) => !s.isHeld && !s.isLoose && s.drawn).map((s) => s.drawn)}
      />
    </>
  );
}

const ofReach = ({ from, name }: Reach): Shown => ({ of: "connector", from, name });

function Connectors({ box, shown, onShow }: ListProps) {
  return connectorsOf(box).map(({ from, name, its }) => (
    <Folder
      key={from}
      id={`connectors:${from}`}
      name={name}
      many={its.length}
      holds={shown.of === "connector" && shown.from === from}
    >
      {its.map((c) => (
        <Row
          key={c.name}
          sign={<Cap state={c.state} />}
          name={c.name}
          end={c.can === null ? STATE[c.state] : figure(c.can)}
          now={shown.of === "connector" && shown.from === c.from && shown.name === c.name}
          onPress={() => onShow(ofReach(c))}
        />
      ))}
    </Folder>
  ));
}

function Plugins({ box, shown, onShow }: ListProps) {
  const row = (set: SkillSet) => (
    <Row
      key={set.id}
      sign={<Sign of="box" />}
      name={set.name}
      end={
        set.held?.news
          ? NEW
          : !set.enabled
            ? "off"
            : isEmpty(set)
              ? "empty"
              : (set.version ?? undefined)
      }
      now={
        (shown.of === "plugin" && shown.id === set.id) ||
        (shown.of === "news" && shown.box === set.held?.box)
      }
      onPress={() => onShow({ of: "plugin", id: set.id })}
    >
      <SetSwitch set={set} box={box} />
    </Row>
  );
  const [borrowed, others] = [true, false].map((ours) => {
    const its = pluginsOf(box).filter((s) => isBorrowed(s) === ours);
    return its.length
      ? [
          <ul key={String(ours)} className="toolbox-rows">
            {its.map(row)}
          </ul>,
        ]
      : [];
  });
  return (
    <Bands
      add={<AddOne kind="plugins" onShow={onShow} />}
      borrowed={borrowed ?? []}
      others={others ?? []}
    />
  );
}

const LIST: Record<Kind, (props: ListProps) => ReactNode> = {
  rules: Rules,
  skills: Skills,
  connectors: Connectors,
  plugins: Plugins,
};

/** The second layer: what there is of a kind, or the ways to add one. */
export function List({ finder, ...props }: ListProps & { finder: Finder }) {
  const { shown, onShow } = props;
  const kind = kindOf(shown);
  const Its = LIST[kind];
  const isAdding = shown.of === "add" || shown.of === "new";
  return (
    <section className="toolbox-layer toolbox-list" aria-label={KIND[kind].name}>
      <div key={`${kind}:${isAdding}`} className="toolbox-scroll">
        {isAdding ? (
          <Add
            finder={finder}
            what={kind === "plugins" ? ONE.plugins : ONE.skills}
            onBack={() => onShow({ of: "kind", kind })}
            onOwn={kind === "skills" ? () => onShow({ of: "new" }) : undefined}
          />
        ) : (
          <Its {...props} />
        )}
      </div>
    </section>
  );
}

type InsideProps = { part: Part | null; onPart: (part: Part) => void; onShow: (s: Shown) => void };

export const isEmpty = (set: SkillSet) =>
  ![set.skills, set.connectors, set.commands, set.helpers, set.runs].some((all) => all.length);

/** One row that is read when it is pressed. */
const partRow = ({ part, onPart }: InsideProps, to: Part) => ({
  now: samePart(part, to),
  onPress: () => onPart(to),
});

/** The file that is read now, if one is. */
const fileOf = ({ part }: InsideProps) => (part?.of === "file" ? part.file : "");

/** Files as they lie: those of this folder, then each folder in it. `at` is where it stands, from where the files are read. */
function Files({
  files,
  at,
  ...props
}: InsideProps & { files: { path: string; helper: boolean }[]; at: string }) {
  const folders = new Map<string, typeof files>();
  for (const file of files) {
    const [folder = "", ...rest] = file.path.split("/");
    if (rest.length)
      folders.set(folder, [...(folders.get(folder) ?? []), { ...file, path: rest.join("/") }]);
  }
  return (
    <>
      {files
        .filter((f) => !f.path.includes("/"))
        .map((f) => (
          <Row
            key={f.path}
            sign={<Sign of={f.helper ? "program" : "file"} size={16} />}
            name={f.path}
            title={f.path}
            {...partRow(props, { of: "file", file: `${at}/${f.path}` })}
          />
        ))}
      {[...folders].map(([name, its]) => (
        <li key={`${name}/`}>
          <Folder
            id={`files:${at}/${name}`}
            name={name}
            many={its.length}
            holds={fileOf(props).startsWith(`${at}/${name}/`)}
          >
            <Files {...props} files={its} at={`${at}/${name}`} />
          </Folder>
        </li>
      ))}
    </>
  );
}

/** The note on one, over what it says itself. */
const MyNote = ({ note, ...props }: InsideProps & { note: string | null | undefined }) =>
  note ? (
    <Group name="My note on it">
      <Row
        sign={<Sign of="paper" size={16} />}
        name="My note"
        title={note}
        {...partRow(props, { of: "note", path: note })}
      />
    </Group>
  ) : null;

/** What is new in one that is held: the files that are others now, then the parts that stayed the same. */
function InNews({ set, news, ...props }: InsideProps & { set: SkillSet; news: News }) {
  const texts = [...set.commands, ...set.helpers];
  const parts = [
    ...set.skills.map((s) => ({ at: `${s.at}/`, name: s.name })),
    ...texts.map((t) => ({ at: t.file, name: t.name })),
  ];
  const same = parts.filter((p) => !news.files.some((f) => f.file.startsWith(p.at)));
  const short = (file: string) => file.replace(/^(?:skills|commands|agents)\//, "");
  return (
    <>
      <Group name={news.version ? `New in ${news.version}` : "New"}>
        {news.files.map(({ file, kind }) => {
          const isFile = !file.startsWith("connector:");
          return (
            <Row
              key={file}
              sign={<Sign of={isFile ? "file" : "connector"} size={16} />}
              name={isFile ? short(file) : file.replace("connector:", "")}
              title={file}
              end={newsKind(kind)}
              tone="runs"
              {...(isFile ? partRow(props, { of: "file", file }) : {})}
            />
          );
        })}
        {news.gone.map((name) => (
          <Row
            key={name}
            sign={<Sign of="box" size={16} />}
            name={name}
            end="deleted"
            tone="runs"
          />
        ))}
      </Group>
      {same.length > 0 && (
        <Group name="Unchanged">
          {same.map((p) => (
            <Row key={p.at} sign={<Key opened={null} off={false} />} name={p.name} />
          ))}
        </Group>
      )}
    </>
  );
}

function InSkill({ box, found, ...props }: InsideProps & { box: Known; found: Found }) {
  const { skill, set } = found;
  const named = useNotesNamed(skill.names);
  const at = (file: string): Part => ({ of: "file", file: `${skill.at}/${file}` });
  const began = found.own?.began && box.sets.find((s) => s.held?.box === found.own?.began);
  const wanted = reachOf(box, set, skill);
  return (
    <>
      <MyNote note={set?.held?.note} {...props} />
      <Group name="Read when it's opened">
        <Row
          sign={<Sign of="file" size={16} />}
          name={SKILL_FILE}
          end={figure(skill.words)}
          {...partRow(props, at(SKILL_FILE))}
        />
      </Group>
      {skill.beside.length > 0 && (
        <Group name="Files next to it" many={skill.beside.length}>
          <Files {...props} files={skill.beside} at={skill.at} />
        </Group>
      )}
      {skill.names.length > 0 && (
        <Group name="Mentioned in its text">
          {skill.names.map((name) => {
            const path = named.get(name);
            return (
              <Row
                key={name}
                sign={<Sign of="go" size={15} />}
                name={name}
                title={path}
                {...(path ? partRow(props, { of: "note", path }) : {})}
              />
            );
          })}
        </Group>
      )}
      {began && (
        <Group name="Started as">
          <Row
            sign={<Sign of="box" size={16} />}
            name={began.name}
            end={began.held?.news ? NEW : undefined}
            onPress={() =>
              props.onShow(
                began.held?.news
                  ? { of: "news", box: began.held.box, kind: "skills" }
                  : { of: "plugin", id: began.id },
              )
            }
          />
        </Group>
      )}
      {wanted.length > 0 && (
        <Group name="Could use">
          {wanted.map((group) =>
            group.map((c, i) => (
              <Row
                key={`${group[0]?.name}:${c.name}`}
                sign={<Cap state={c.state} />}
                name={c.name}
                end={i > 0 ? `or ${group[0]?.name}` : STATE[c.state]}
                onPress={() => props.onShow(ofReach(c))}
              />
            )),
          )}
        </Group>
      )}
      {skill.programs.length > 0 && (
        <Group name="Calls">
          {skill.programs.map((name) => (
            <Row key={name} sign={<Sign of="program" size={16} />} name={name} />
          ))}
        </Group>
      )}
    </>
  );
}

function InConnector({ name, ...props }: InsideProps & { name: string }) {
  const { part } = props;
  const abilities = useAbilities(name);
  const groups = [
    ["Changes something", false],
    ["Only reads", true],
    ["Doesn't say", null],
  ] as const;
  return groups.map(([called, looks]) => {
    const its = abilities.filter((a) => a.looks === looks);
    return (
      its.length > 0 && (
        <Folder
          key={called}
          id={`can:${name}:${called}`}
          name={called}
          many={its.length}
          holds={part?.of === "ability" && its.some((a) => a.name === part.name)}
        >
          {its.map((a) => (
            <Row
              key={a.name}
              name={abilityName(a.name)}
              title={a.name}
              {...partRow(props, { of: "ability", name: a.name })}
            />
          ))}
        </Folder>
      )
    );
  });
}

/** A switch for each part of a plugin: chosen, while it is looked at; on or off, once it was taken; none, where Claude alone switches it. */
function InPlugin({ set, finder, ...props }: InsideProps & { set: SkillSet; finder: Finder }) {
  const isLooked = set.id === LOOKED;
  const beside = (part: string, name: string, on = !isOffAt(part)) =>
    isLooked ? (
      <Choose finder={finder} part={part} name={name} />
    ) : (
      <PartSwitch set={set} part={part} name={name} on={on} />
    );
  const file = fileOf(props);
  /** A folder of the plugin, by what is in it. */
  const folder = (name: string, files: readonly string[]) => ({
    id: `plugin:${set.id}:${name}`,
    name,
    many: files.length,
    holds: files.includes(file),
  });
  return (
    <>
      {set.runs.length > 0 && (
        <Group>
          <Row
            sign={<Sign of="run" size={17} />}
            name="Runs by itself"
            end={isLooked ? "left out" : figure(set.runs.length)}
            tone="runs"
            {...partRow(props, { of: "runs" })}
          />
        </Group>
      )}
      {set.skills.length > 0 && (
        <Folder
          {...folder(
            "Skills",
            set.skills.map((s) => `${s.at}/${SKILL_FILE}`),
          )}
          // one is about to choose among them
          begins={isLooked || undefined}
        >
          {set.skills.map((s) => (
            <Row
              key={s.at}
              sign={<Key opened={s.opened} off={!isKnown({ set }, s)} />}
              name={s.name}
              {...partRow(props, { of: "file", file: `${s.at}/${SKILL_FILE}` })}
            >
              {beside(s.at, s.name)}
            </Row>
          ))}
        </Folder>
      )}
      {set.commands.length > 0 && (
        <Folder
          {...folder(
            "Commands",
            set.commands.map((c) => c.file),
          )}
        >
          {set.commands.map((c) => (
            <Row
              key={c.file}
              sign={<Sign of="program" size={16} />}
              name={`/${c.name}`}
              title={c.line}
              {...partRow(props, { of: "file", file: c.file })}
            >
              {beside(c.file, `/${c.name}`)}
            </Row>
          ))}
        </Folder>
      )}
      {set.helpers.length > 0 && (
        <Folder
          {...folder(
            "Helpers",
            set.helpers.map((h) => h.file),
          )}
        >
          {set.helpers.map((h) => (
            <Row
              key={h.file}
              sign={<Sign of="helper" size={16} />}
              name={h.name}
              title={h.line}
              {...partRow(props, { of: "file", file: h.file })}
            >
              {beside(h.file, h.name)}
            </Row>
          ))}
        </Folder>
      )}
      {set.connectors.length > 0 && (
        <Folder
          {...folder(
            "Connectors",
            set.connectors.map((c) => c.name),
          )}
          holds={false}
        >
          {set.connectors.map((c) => (
            <Row
              key={c.name}
              sign={<Cap state={stateOf(c.setUp)} />}
              name={c.name}
              end={c.off ? "off" : STATE[stateOf(c.setUp)]}
              onPress={
                isLooked || c.off
                  ? undefined
                  : () => props.onShow({ of: "connector", from: set.id, name: c.name })
              }
            >
              {beside(connectorPart(c.name), c.name, !c.off)}
            </Row>
          ))}
        </Folder>
      )}
      {set.about.length > 0 && (
        <Folder {...folder("About it", set.about)}>
          {set.about.map((file) => (
            <Row
              key={file}
              sign={<Sign of="file" size={16} />}
              name={file}
              {...partRow(props, { of: "file", file })}
            />
          ))}
        </Folder>
      )}
    </>
  );
}

/** The note on what is shown: on one that is held, or that waits. */
export const noteOf = (box: Known, shown: Shown, set: SkillSet | null): string | null =>
  (shown.of === "waiting"
    ? box.wanted.find((w) => w.link === shown.link)?.note
    : shown.of === "news"
      ? box.sets.find((s) => s.held?.box === shown.box)?.held?.note
      : set?.held?.note) ?? null;

/** Whether the thing looked at has something in it: only then there is a third layer. */
export function hasInside(
  box: Known,
  shown: Shown | null,
  found: Found | null,
  finder: Finder,
): boolean {
  if (shown?.of === "add" || shown?.of === "waiting" || shown?.of === "news")
    return lookedOf(box, finder, shown) !== null;
  if (shown?.of === "skill") return found !== null;
  if (shown?.of === "plugin") {
    const set = setOf(box, shown.id);
    return set !== undefined && (!isEmpty(set) || set.about.length > 0);
  }
  return (
    shown?.of === "connector" &&
    connectorsOf(box).some(({ its }) =>
      its.some((c) => c.from === shown.from && c.name === shown.name && c.can),
    )
  );
}

/** The third layer: what is in the one that is looked at. */
export function Inside({
  box,
  shown,
  found,
  finder,
  ...props
}: InsideProps & { box: Known; shown: Shown; found: Found | null; finder: Finder }) {
  const looked = lookedOf(box, finder, shown);
  const news = looked?.news;
  const set = shown.of === "plugin" ? setOf(box, shown.id) : looked?.set;
  const name = set?.name ?? looked?.from ?? ("name" in shown ? shown.name : "");
  return (
    <section
      className="toolbox-layer toolbox-inside"
      aria-label={`In ${name}`}
      data-foot={looked?.set && !news ? "" : undefined}
    >
      <div key={`${shown.of}:${looked?.path ?? ""}:${name}`} className="toolbox-scroll">
        {found && <InSkill box={box} found={found} {...props} />}
        {set && !found && <MyNote note={noteOf(box, shown, set)} {...props} />}
        {set && news && <InNews set={set} news={news} {...props} />}
        {set && !news && <InPlugin set={set} finder={finder} {...props} />}
        {shown.of === "connector" && <InConnector name={shown.name} {...props} />}
        {looked && looked.several.length > 0 && (
          <Group name="Plugins in it" many={looked.several.length}>
            {looked.several.map((one) => (
              <Row
                key={one.path}
                sign={<Sign of="box" />}
                name={one.name}
                title={one.line}
                onPress={() => void finder.lookAt({ inner: one.path })}
              />
            ))}
          </Group>
        )}
      </div>
      {looked?.set && !news && <Take finder={finder} looked={looked} />}
    </section>
  );
}

/** The arrows go through the layers: up and down in one, right into a folder or the next layer, left back. */
export function onArrow(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  const at = document.activeElement;
  const layer = at?.closest<HTMLElement>(".toolbox-layer");
  if (!step || !layer || !(at instanceof HTMLButtonElement) || e.altKey || e.metaKey || e.ctrlKey)
    return;
  const rows = (of: Element) => [
    ...of.querySelectorAll<HTMLElement>(".toolbox-row-go, .toolbox-kind"),
  ];
  // on a folder, right opens it and left closes it, before they lead on
  if (at.ariaExpanded === (step > 0 ? "false" : "true") && !/Up|Down/.test(e.key)) {
    e.preventDefault();
    return at.click();
  }
  let next: HTMLElement | undefined;
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    const all = rows(layer);
    // from a switch it goes on from the row the switch stands in
    const now = all.findIndex((r) => r === at || r.closest(".toolbox-row")?.contains(at));
    next = all[now + step];
  } else {
    const layers = [...e.currentTarget.querySelectorAll<HTMLElement>(".toolbox-layer")];
    const beside = layers[layers.indexOf(layer) + step];
    next = beside && (rows(beside).find((r) => r.ariaCurrent) ?? rows(beside)[0]);
  }
  if (!next) return;
  e.preventDefault();
  next.focus({ preventScroll: true });
  intoView(next.closest<HTMLElement>(".toolbox-row"));
}
