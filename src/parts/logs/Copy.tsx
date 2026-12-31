import { useCopied } from "@myux/kit";

// COPY, over every prompt: its words as they were written, into the clipboard; the button says so.

const line = {
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const SIGNS = {
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" {...line} />
      <path d="M15.5 5.5a2 2 0 0 0-2-2h-7a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2" {...line} />
    </>
  ),
  done: <path d="m5 12.5 4.5 4.5L19 7.5" {...line} strokeWidth={2.2} />,
};

export function Copy({ text }: { text: string }) {
  const [copied, copy] = useCopied();
  return (
    <button
      type="button"
      className={`logs-tool${copied ? " done" : ""}`}
      disabled={!text.trim()}
      onClick={() => copy(text)}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        {copied ? SIGNS.done : SIGNS.copy}
      </svg>
      {copied === null ? "Copy" : copied ? "Copied" : "Couldn't copy"}
    </button>
  );
}
