import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";

// THE COLOUR RUNS ON: what is pressed in one layer opens into the whole height of the next. Drawn in the
// gaps between the layers, measured from where both stand now, and anew when anything there moves.

/** As many as there can be gaps between four layers. */
const GAPS = [0, 1, 2];
/** The next layer's corners stay round. */
const CORNER = 20;

const NONE = { d: "", isShown: false };
type Pour = typeof NONE;

/** From a side this high into one that high, over a gap this wide. */
function pour(x: number, top: number, bottom: number, to: number, height: number): string {
  const bend = (to - x) * 0.55;
  const [up, down] = [CORNER, height - CORNER];
  return `M${x},${top}C${x + bend},${top} ${to - bend},${up} ${to},${up}L${to},${down}C${to - bend},${down} ${x + bend},${bottom} ${x},${bottom}Z`;
}

export function Pours() {
  const svg = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState<Pour[]>([]);
  // after every change of the page: which one is pressed, and what stands beside it
  useLayoutEffect(() => {
    const ground = svg.current?.parentElement;
    if (!ground) return;
    const measure = () => {
      const its = ground.getBoundingClientRect();
      const layers = [...ground.querySelectorAll(":scope > .toolbox-layer")];
      const now = GAPS.map((i): Pour => {
        const [from, to] = [layers[i], layers[i + 1]];
        const row = from?.querySelector("[data-now]");
        if (!from || !to || !row) return NONE;
        const [a, b, c] = [from, row, to].map((e) => e.getBoundingClientRect());
        if (!a || !b || !c || c.left - a.right < 4) return NONE;
        // one that was scrolled away keeps to the edge it left by
        const inside = (y: number) => Math.min(Math.max(y, a.top + CORNER), a.bottom - CORNER);
        // a kind is a card with round corners of its own
        const round = i === 0 ? CORNER : 0;
        const [top, bottom] = [inside(b.top + round), inside(b.bottom - round)];
        const d = pour(
          a.right - its.left - 0.5,
          top - its.top,
          bottom - its.top,
          c.left - its.left + 0.5,
          c.height,
        );
        return { d, isShown: bottom - top > 2 };
      });
      setDrawn((was) => (JSON.stringify(was) === JSON.stringify(now) ? was : now));
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(ground);
    // a folder that opens or closes moves what stands under it
    for (const group of ground.querySelectorAll(".toolbox-group")) sizes.observe(group);
    ground.addEventListener("scroll", measure, true);
    return () => {
      sizes.disconnect();
      ground.removeEventListener("scroll", measure, true);
    };
  });
  return (
    <svg ref={svg} className="toolbox-pours" aria-hidden="true">
      {GAPS.map((i) => {
        const { d, isShown } = drawn[i] ?? NONE;
        return (
          <path
            key={i}
            data-shown={isShown || undefined}
            style={(d ? { d: `path("${d}")` } : {}) as CSSProperties}
          />
        );
      })}
    </svg>
  );
}
