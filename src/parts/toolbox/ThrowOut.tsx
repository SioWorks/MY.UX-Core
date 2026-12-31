import { Button, REFUSED, type SkillSet, usePart } from "@myux/kit";
import { useState } from "react";
import { useToolbox } from "./box";

/** Takes what was borrowed out of the home, asked first: its folder goes into the computer's bin. */
export function ThrowOut({ set }: { set: SkillSet }) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  const { held } = set;
  if (!held) return null;
  if (!asking) return <Button onClick={() => setAsking(true)}>Remove it from my home</Button>;
  return (
    <div className="toolbox-sure" role="alertdialog" aria-label={`Remove ${set.name}`}>
      <span>
        borrowed/{held.box} goes into the bin, and its shortcut is removed.
        {held.from && ` ${held.from} stays on GitHub as it is.`}
      </span>
      <Button
        main
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await skills?.throwOut(held.box);
          setBusy(false);
          if (r && !r.ok) return setNo(REFUSED[r.reason]);
          again();
        }}
      >
        Move to bin
      </Button>
      <Button disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </Button>
      {no && (
        <small role="status" className="toolbox-no">
          {no}
        </small>
      )}
    </div>
  );
}
