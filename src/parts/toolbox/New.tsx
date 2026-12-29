import {
  Button,
  Field,
  isSkillName,
  LINE_LIMIT,
  REFUSED,
  skillNameOf,
  TextArea,
  usePart,
} from "@myux/kit";
import { useId, useState } from "react";
import { plural } from "./box";

// A NEW SKILL: its name, and its line — when it is for, all an AI sees of it at the start. How it goes
// is written where every text is, in the Desk.

export function New({
  onMade,
  onClose,
}: {
  onMade: (folder: string) => void;
  onClose?: () => void;
}) {
  const { skills } = usePart();
  const id = useId();
  const [typed, setTyped] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  const name = skillNameOf(typed);
  const words = line.match(/\S+/g)?.length ?? 0;
  const make = async () => {
    setBusy(true);
    setNo(null);
    const r = await skills?.make(name, line);
    setBusy(false);
    if (r?.ok) onMade(name);
    else if (r) setNo(REFUSED[r.reason]);
  };
  return (
    <form
      className="toolbox-new"
      aria-label="New skill"
      onSubmit={(e) => {
        e.preventDefault();
        void make();
      }}
    >
      <div>
        <label className="toolbox-new-head" htmlFor={`${id}-name`}>
          Its name
          {name !== typed && name && <code className="toolbox-new-end-of">{name}</code>}
        </label>
        <Field
          id={`${id}-name`}
          autoFocus
          value={typed}
          placeholder="water-the-beds"
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      <div>
        <label className="toolbox-new-head" htmlFor={`${id}-line`}>
          When it is for
          {words > 0 && (
            <small className="toolbox-new-end-of">{plural(words, "word")}, every session</small>
          )}
        </label>
        <TextArea
          id={`${id}-line`}
          rows={5}
          value={line}
          maxLength={LINE_LIMIT}
          placeholder={'What it does. Use it when I say "…". Not for …'}
          onChange={(e) => setLine(e.target.value)}
        />
      </div>
      {no && (
        <p role="status" className="toolbox-new-no">
          {no}
        </p>
      )}
      <div className="toolbox-new-end">
        {onClose && <Button onClick={onClose}>Close</Button>}
        <Button main type="submit" disabled={busy || !isSkillName(name) || !line.trim()}>
          Make it
        </Button>
      </div>
    </form>
  );
}
