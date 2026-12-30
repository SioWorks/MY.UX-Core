import {
  Count,
  type PartNotes,
  type PartSkills,
  type SharedLook,
  shareLook,
  usePart,
  useShared,
} from "@myux/kit";

// WHAT WAITS IN THE TOOLBOX, for its count in the bar: those on the list, and those in which something is
// new. Read from the home alone; GitHub is asked by the page.

type Waits = { wanted: number; news: number };
type Look = SharedLook<Waits> & { again(): void };
const looks = new WeakMap<PartSkills, Look>();

function lookOf(skills: PartSkills, notes: PartNotes | undefined): Look {
  const there = looks.get(skills);
  if (there) return there;
  let again = () => {};
  const look = {
    ...shareLook<Waits>(
      async () => {
        const r = await skills.waits();
        return r.ok ? r.value : null;
      },
      (now) => {
        again = now;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const stop = notes?.onChange(({ path }) => {
          if (!path.startsWith("brains/Toolbox/") && !path.startsWith("borrowed/")) return;
          clearTimeout(timer);
          timer = setTimeout(now, 500);
        });
        window.addEventListener("focus", now);
        return () => {
          stop?.();
          clearTimeout(timer);
          window.removeEventListener("focus", now);
        };
      },
    ),
    again: () => again(),
  };
  looks.set(skills, look);
  return look;
}

/** How many wait; `again` once something was taken, or GitHub was asked. */
export function useWaits(): { waits: Waits | null; again: () => void } {
  const { skills, notes } = usePart();
  const look = skills ? lookOf(skills, notes) : null;
  return { waits: useShared<Waits>(look), again: () => look?.again() };
}

export function ToolboxBadge() {
  const { waits } = useWaits();
  const n = waits ? waits.wanted + waits.news : 0;
  return n ? <Count key={n}>{n}</Count> : null;
}
