import {
  Button,
  CARE_SKILL,
  markdown,
  REFUSED,
  SKILL_FILE,
  SKILLS,
  type SkillSet,
  skillNameOf,
  useCopied,
  usePart,
} from "@myux/kit";
import { type ReactNode, useMemo, useState } from "react";
import { type Known, mineOf, useToolbox } from "./box";
import { TOO_BIG } from "./find";
import { useReading } from "./read";
import { Sign } from "./signs";

// WHAT ONE THINKS OF A SKILL: the person's own AI judges it, in a session of its own, and writes down what
// it found, in a note of the brain `Toolbox`. MY.UX hands it the line to begin with, and shows what stands
// in the note beside the skill. It asks no AI itself, and changes nothing in that note.

/** The newest of what an AI found, out of the note on one: what stands under that heading, down to the one before it. */
export function foundIn(note: string): { when: string; text: string } | null {
  const at = /^##[ \t]+What my AI found[ \t]*$/im.exec(note);
  if (!at) return null;
  const [its = ""] = note.slice(at.index + at[0].length).split(/^##[ \t]/m);
  const [whole = "", newest] = its.split(/^###[ \t]+/m);
  const [when = "", ...rest] = newest === undefined ? ["", whole] : newest.split("\n");
  const text = rest.join("\n").trim();
  return text ? { when: when.trim(), text } : null;
}

/** What the person's AI found, where a note says so. */
export function Says({ box, note }: { box: Known; note: string | null }) {
  const read = useReading(box, null, note ? { of: "note", path: note } : null);
  const text = read && "text" in read ? read.text : "";
  const found = useMemo(() => foundIn(text), [text]);
  const drawn = useMemo(() => found && markdown(found.text), [found]);
  if (!found) return null;
  return (
    <section className="toolbox-says" aria-label="What my AI found">
      <header>
        <Sign of="eye" size={18} />
        <b>What my AI found</b>
        <small className="toolbox-says-when">{found.when}</small>
      </header>
      <div className="mx-md">{drawn}</div>
    </section>
  );
}

/** Copies the line an AI is asked with. Only where the skill that tells it how is in the home. */
export function AskAi({ box, line }: { box: Known; line: string }) {
  const [copied, copy] = useCopied();
  if (!mineOf(box, CARE_SKILL)) return null;
  const whole = `${line} You'll find how to do it in ${SKILLS}/${CARE_SKILL}/${SKILL_FILE} in my home.`;
  return (
    <Button onClick={() => copy(whole)} title={`Copies: ${whole}`}>
      {copied === null ? "Ask my AI" : copied ? "Copied, now paste it" : "Couldn't copy it"}
    </Button>
  );
}
export const askOf = {
  wanted: (link: string) => `Look after ${link} and tell me whether I should take it.`,
  held: ({ name, held }: SkillSet) => `Look after ${name}, which I hold in borrowed/${held?.box}.`,
  news: (name: string, box: string) =>
    `Something is new in ${name}, which I hold in borrowed/${box}. Should I take it or stay?`,
};

/** A button that does one thing for good, and says beside it where that was not to be. */
function Doing({
  name,
  main,
  what,
  no,
}: {
  name: string;
  main?: boolean;
  what: () => Promise<string | null>;
  no?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      {said && (
        <small role="status" className="toolbox-no">
          {said}
        </small>
      )}
      <Button
        main={main}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setSaid(await what());
          setBusy(false);
        }}
      >
        {name}
      </Button>
      {no}
    </>
  );
}

/** Copies a borrowed skill into the person's own, asked first, and switches the borrowed one off. */
export function MakeMine({
  set,
  part,
  onMade,
}: {
  set: SkillSet;
  part: string;
  onMade: (folder: string) => void;
}) {
  const { skills } = usePart();
  const [asking, setAsking] = useState(false);
  const { box } = set.held ?? {};
  const its = part.split("/").pop();
  const name = skillNameOf(`my-${its}`);
  if (!box || !skills) return null;
  if (!asking) return <Button onClick={() => setAsking(true)}>Make it mine</Button>;
  return (
    <div className="toolbox-sure" role="alertdialog" aria-label={`Make ${its} mine`}>
      <span>
        MY.UX copies it to skills/{name}, and you can change it there. The one from {set.name} stays
        in borrowed/{box}, and MY.UX switches it off.
      </span>
      <Doing
        name="Copy it"
        main
        what={async () => {
          const r = await skills.own(box, part);
          if (r.ok) onMade(r.value);
          return r.ok
            ? null
            : r.reason === "exists"
              ? `${name} is already there.`
              : REFUSED[r.reason];
        }}
        no={<Button onClick={() => setAsking(false)}>Leave it as it is</Button>}
      />
    </div>
  );
}

/** Brings a loose skill home, asked first: what lay in the AI's folder goes into the computer's bin. */
export function BringHome({
  set,
  folder,
  onMade,
}: {
  set: SkillSet;
  folder: string;
  onMade: (folder: string) => void;
}) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const [asking, setAsking] = useState(false);
  const { loose } = set;
  if (!loose || !skills) return null;
  if (!asking)
    return (
      <Button main onClick={() => setAsking(true)}>
        Bring it into my home
      </Button>
    );
  return (
    <div className="toolbox-sure" role="alertdialog" aria-label={`Bring ${folder} home`}>
      <span>
        It moves to skills/{folder}. The one that's there now goes into the bin, and a shortcut
        takes its place.
      </span>
      <Doing
        name="Bring it"
        main
        what={async () => {
          const r = await skills.bring(loose, folder);
          if (!r.ok)
            return r.reason === "exists"
              ? `You have a skill called ${folder} already.`
              : r.reason === "name"
                ? "The name can only have small letters, numbers and hyphens. Rename the folder and the name at the top of its SKILL.md, then try again."
                : r.reason === "too-large"
                  ? TOO_BIG
                  : REFUSED[r.reason];
          again();
          onMade(folder);
          return null;
        }}
        no={<Button onClick={() => setAsking(false)}>Leave it there</Button>}
      />
    </div>
  );
}
