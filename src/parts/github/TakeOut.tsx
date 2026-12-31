import { Button, GITHUB_REFUSED, type GitHubRefusal, type Standing, usePart } from "@myux/kit";
import { useState } from "react";
import { some } from "./words";

/** Takes a repository out of the home, asked first: its folder goes into the computer's bin, and GitHub keeps its own. */
export function TakeOut({
  name,
  on,
  standing,
  onOut,
}: {
  name: string;
  /** "owner/name", on GitHub. */
  on: string;
  standing: Standing | null;
  onOut: () => void;
}) {
  const { github: asked } = usePart();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  if (!asked) return null;
  if (!asking) return <Button onClick={() => setAsking(true)}>Remove it from my home</Button>;
  const alone = [
    standing?.toCommit ? `${some(standing.toCommit, "file", "files")} not committed` : "",
    standing?.toPush ? `${some(standing.toPush, "commit", "commits")} not pushed` : "",
  ].filter(Boolean);
  const takeOut = async () => {
    setBusy(true);
    setNo(null);
    const r = await asked.takeOut(name);
    if (r.ok) return onOut();
    setBusy(false);
    setNo(r.reason);
  };
  return (
    <div className="github-sure" role="alertdialog" aria-label={`Remove ${name}`}>
      <span className="github-sure-said">
        github/{name} goes into the bin and disappears from this page. {on} stays on GitHub as it
        is.
        {alone.length > 0 && <b> {alone.join(" and ")}. You have that nowhere else.</b>}
      </span>
      <Button main disabled={busy} onClick={() => void takeOut()}>
        Move to bin
      </Button>
      <Button disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </Button>
      {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
    </div>
  );
}
