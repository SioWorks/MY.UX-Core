// A FIELD FOR EVERY WEIGHT: things laid side by side in a room so that each has a surface as large as it
// weighs, and as near to a square as it goes. They stand in the order they come, the first at the top left;
// from heavy to light they come nearest to squares.

export type Field<T> = { of: T; x: number; y: number; w: number; h: number };

const sum = (row: readonly number[]) => row.reduce((n, a) => n + a, 0);

/** How far the worst of a row is from a square, 1 being one: the row lies along a side this long. */
function worst(row: readonly number[], side: number): number {
  const all = sum(row);
  return Math.max(
    (side * side * Math.max(...row)) / (all * all),
    (all * all) / (side * side * Math.min(...row)),
  );
}

export function fieldsOf<T>(
  things: readonly { of: T; weight: number }[],
  width: number,
  height: number,
): Field<T>[] {
  const some = things.filter((t) => t.weight > 0);
  const all = sum(some.map((t) => t.weight));
  if (!all || width <= 0 || height <= 0) return [];
  const scale = (width * height) / all;
  const laid: Field<T>[] = [];
  let [x, y, w, h] = [0, 0, width, height];
  for (let next = 0; next < some.length; ) {
    const side = Math.min(w, h);
    const row: number[] = [];
    let end = next;
    // a row takes one more for as long as that brings its things nearer to squares
    for (; end < some.length; end++) {
      const surface = (some[end]?.weight ?? 0) * scale;
      if (row.length && worst([...row, surface], side) > worst(row, side)) break;
      row.push(surface);
    }
    const thick = sum(row) / side;
    let along = 0;
    for (const [i, { of }] of some.slice(next, end).entries()) {
      const long = (row[i] ?? 0) / thick;
      laid.push(
        w >= h
          ? { of, x, y: y + along, w: thick, h: long }
          : { of, x: x + along, y, w: long, h: thick },
      );
      along += long;
    }
    if (w >= h) [x, w] = [x + thick, w - thick];
    else [y, h] = [y + thick, h - thick];
    next = end;
  }
  return laid;
}
