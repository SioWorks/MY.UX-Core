import { Pill } from "@myux/kit";
import type { CSSProperties } from "react";
import { tint } from "./colour";
import { parseLog } from "./read";
import { Sheet } from "./Sheet";
import { firstWords, Hollow } from "./Turns";
import { slots } from "./write";

// THE MODULE'S PICTURE: a small log, made up, drawn by the pieces that draw a real one — so the
// picture is always what the module looks like now.

const said: [string, string][] = [
  [
    "Help me plan the spring garden.",
    "**Three beds, by the light they get.** What each needs:\n\n- **The south wall:** tomatoes, from the middle of May\n- **The shade:** lettuce, from March",
  ],
  ["Write me a list for March.", "**March:** sow the lettuce, turn the compost, mend the fence."],
];
const lines = slots(1, 12);
const { turns } = parseLog(
  lines.join("\n").replace(/^(##+) (Prompt|Answer) (\d+):$/gm, (heading, _, kind, n) => {
    const words = said[Number(n) - 1]?.[kind === "Prompt" ? 0 : 1];
    return words ? `${heading}\n${words}` : heading;
  }),
);

export function Example() {
  return (
    <div className="logs-example">
      <div className="logs-example-page">
        <div className="logs-head">
          <span
            className="logs-session"
            style={{ "--series": tint("Garden").fill } as CSSProperties}
          >
            G.1
          </span>
          <div className="logs-head-text">
            <h2>The spring garden</h2>
          </div>
          <Pill tone="now">Ongoing</Pill>
        </div>
        <div className="logs-sheet">
          <Sheet turns={turns} last={said.length} />
        </div>
      </div>
      <div className="logs-example-turns">
        <div className="logs-index-head">Turns</div>
        {said.map(([prompt], i) => (
          <div key={prompt} className="logs-ix" aria-current={i === said.length - 1}>
            <span className="n">{i + 1}</span>
            <span className="w">{firstWords(prompt)}</span>
          </div>
        ))}
        <Hollow from={said.length + 1} to={turns.length} />
      </div>
    </div>
  );
}
