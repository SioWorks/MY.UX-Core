import { Button, Pill } from "@myux/kit";
import { useState } from "react";
import { openingLine } from "./newlog";
import { useFirst, useRoot } from "./useReading";

/** The session's start, on the log just made: what the AI is told first, to copy. */
export function Start({
  path,
  series,
  own,
  said,
}: {
  path: string;
  /** The series' folder: what it reads first is told, where it has such a list. */
  series: string;
  /** The log names notes only its session reads. */
  own: boolean;
  /** What could not be written with the log, in words. */
  said: string | null;
}) {
  const line = openingLine(path, { root: useRoot(), first: useFirst(series), own });
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = () =>
    void navigator.clipboard.writeText(line).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  return (
    <section className="logs-start" aria-label="Start the session">
      <div className="logs-start-text">
        <b>Start the session</b>
        <code>{line}</code>
        {said && <small role="status">{said}</small>}
        {copied === false && <small role="status">Select the line and copy it.</small>}
      </div>
      {copied && <Pill tone="good">Copied</Pill>}
      <Button main onClick={copy}>
        Copy the opening line
      </Button>
    </section>
  );
}
