import { CorrectedWords, useWriting } from "@myux/kit";
import { Copy } from "./Copy";

// THE PROMPT BEING WRITTEN: its field, and over it Correct, for all of it, and Copy. Nothing
// reaches the file but by the Desk's Save.

export function PromptField({
  name,
  label,
  value,
  readOnly,
  autoFocus,
  onChange,
}: {
  /** Tells this prompt from every other. */
  name: string;
  label: string;
  value: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  onChange: (words: string) => void;
}) {
  const writing = useWriting({ name, label, value, readOnly, autoFocus, onChange });
  const { at, model } = writing;
  return (
    <>
      <div className={`logs-asked writing ${at}`}>
        <div className="logs-over">
          <div className="logs-said">Prompt</div>
          {writing.asks && (
            <button
              type="button"
              className="logs-tool fix"
              disabled={at !== "still" || readOnly || !value.trim()}
              title={
                model
                  ? `Spelling and grammar. Sends this prompt to ${model.aiName}, ${model.name}`
                  : "Spelling and grammar. Needs a key for an AI"
              }
              onClick={writing.correct}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 6h13M4 11h7M4 16h5m3.5.5 3 3 5.5-7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {{ still: "Correct", reading: "Reading", correcting: "Correcting" }[at]}
            </button>
          )}
          <Copy text={value} />
          <CorrectedWords of={writing} disabled={readOnly} />
        </div>
        {writing.area}
        <div className="mx-ring" />
      </div>
      {writing.no && (
        <p className="logs-refused" role="status">
          {writing.no}
        </p>
      )}
    </>
  );
}
