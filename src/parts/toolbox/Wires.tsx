import { useLayoutEffect, useRef, useState } from "react";

// THE WIRES over the shelves, drawn while nothing is pressed: from a skill to what it calls, and from a
// plugin's plug down to the connector that leads to the same place. Measured from where both ends stand
// now, anew when anything there moves or changes its size. An end is named by `data-wire`.

export type Wire = { from: string; to: string; down?: boolean };

export function Wires({ wires }: { wires: Wire[] }) {
  const svg = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState<{ key: string; d: string }[]>([]);
  const key = JSON.stringify(wires);
  useLayoutEffect(() => {
    const over = svg.current;
    const ground = over?.parentElement;
    if (!over || !ground) return;
    const wanted = JSON.parse(key) as Wire[];
    const measure = () => {
      const its = ground.getBoundingClientRect();
      const box = (name: string) =>
        ground.querySelector(`[data-wire="${CSS.escape(name)}"]`)?.getBoundingClientRect();
      setDrawn(
        wanted.flatMap(({ from, to, down }) => {
          const [a, b] = [box(from), box(to)];
          if (!a || !b) return [];
          const [ax, ay] = down
            ? [a.left + a.width / 2 - its.left, a.bottom - its.top]
            : [a.right + 8 - its.left, a.top + a.height / 2 - its.top];
          const [bx, by] = down
            ? [b.left + b.width / 2 - its.left, b.top - its.top]
            : [b.left - its.left, b.top + b.height / 2 - its.top];
          const bend = (down ? by - ay : bx - ax) / 2;
          if (bend < 4) return [];
          const d = down
            ? `M${ax},${ay}C${ax},${ay + bend} ${bx},${by - bend} ${bx},${by}`
            : `M${ax},${ay}C${ax + bend},${ay} ${bx - bend},${by} ${bx},${by}`;
          return [{ key: `${from}>${to}`, d }];
        }),
      );
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(ground);
    ground.addEventListener("transitionend", measure);
    return () => {
      sizes.disconnect();
      ground.removeEventListener("transitionend", measure);
    };
  }, [key]);
  return (
    <svg ref={svg} className="toolbox-wires" aria-hidden="true">
      {drawn.map((wire) => (
        <path key={wire.key} d={wire.d} />
      ))}
    </svg>
  );
}
