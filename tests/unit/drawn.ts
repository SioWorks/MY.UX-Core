// AS MUCH OF REACT as a hook needs to be tried without a window, for what counts there: what is set is
// seen at the next drawing, which comes after the listener that set it; and set to what it is already,
// nothing is drawn.

const cells: unknown[] = [];
let at = 0;
let draw = () => {};
let waits = false;
let effects: (() => void)[] = [];

/** Draws this now, and again after whatever it sets. */
export function mount(drawing: () => void): void {
  cells.length = 0;
  effects = [];
  draw = () => {
    at = 0;
    drawing();
    for (const run of effects.splice(0)) run();
  };
  draw();
}

function again(): void {
  if (waits) return;
  waits = true;
  queueMicrotask(() => {
    waits = false;
    draw();
  });
}

function cell<T>(first: () => T): [T, number] {
  const i = at++;
  if (!(i in cells)) cells[i] = first();
  return [cells[i] as T, i];
}

export function useState<T>(first: T | (() => T)) {
  const [value, i] = cell(() => (typeof first === "function" ? (first as () => T)() : first));
  const set = (to: T | ((was: T) => T)) => {
    const next = typeof to === "function" ? (to as (was: T) => T)(cells[i] as T) : to;
    if (Object.is(next, cells[i])) return;
    cells[i] = next;
    again();
  };
  return [value, set] as const;
}

export function useMemo<T>(make: () => T, on: unknown[]): T {
  const [kept, i] = cell(() => ({ on, value: make() }));
  if (kept.on.every((one, n) => Object.is(one, on[n]))) return kept.value;
  const value = make();
  cells[i] = { on, value };
  return value;
}

export const useCallback = <T>(run: T, on: unknown[]): T => useMemo(() => run, on);
export const useRef = <T>(first: T) => cell(() => ({ current: first }))[0];
/** Run once, after the first drawing. */
export const useEffect = (run: () => unknown) => void cell(() => effects.push(() => void run()));
export const useLayoutEffect = useEffect;
