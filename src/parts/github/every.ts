import { type PartGitHub, type SharedLook, shareLook, usePart, useShared } from "@myux/kit";
import type { Each } from "./lines";
import { AGAIN_MS, inTheirOrder, isOld, isUnseen, seenVersions } from "./repositories";
import { askAt, kept, lookAt } from "./stood";

// WHAT THE DECK KNOWS of the repositories: every one of them, looked at once for all its pieces.
// What is known already stands there at once; what GitHub says comes as it is told. GitHub is asked
// no more than by the page: its last answer holds for a few minutes.

type Told = Pick<Each, "standing" | "about">;

/** One for each home: what is known of one says nothing of another. */
const looks = new Map<string, SharedLook<Each[]>>();

function lookOf(github: PartGitHub, homeKey: string): SharedLook<Each[]> {
  const there = looks.get(homeKey);
  if (there) return there;
  const told = new Map<string, Told>();
  let last: Each[] = [];
  const shared = shareLook<Each[]>(
    async (soFar) => {
      const began = Date.now();
      const r = await github.all();
      if (!r.ok) return null;
      const all = inTheirOrder(r.value);
      const now = (): Each[] => {
        const seen = seenVersions(homeKey);
        const next = all.map((p) => {
          const { standing = null, about = null } = told.get(p.name) ?? {};
          const isNew = p.followed && isUnseen(seen, p.link, about);
          return { ...p, standing: p.here ? standing : null, about, isNew };
        });
        last = kept(last, next);
        return last;
      };
      const learn = (name: string, more: Partial<Told>) =>
        told.set(name, { standing: null, about: null, ...told.get(name), ...more });
      // the first look says at once which there are
      if (!told.size) soFar(now());
      for (const { name } of all.filter((p) => p.here)) {
        const stands = await lookAt(github, homeKey, name, began);
        // one that cannot be looked at any more has no numbers, the old ones least of all
        learn(name, { standing: stands.ok ? stands.value : null });
      }
      soFar(now());
      await Promise.all(
        all.map(async ({ name, here }) => {
          const about = await github.about(name, false);
          // not reached, GitHub's last word stands; with nobody signed in any more it is let go of
          if (about.ok) learn(name, { about: about.value });
          else if (about.reason === "gh-sign-in" || about.reason === "no-gh")
            learn(name, { about: null });
          const standing = told.get(name)?.standing;
          if (here && standing && isOld(standing.there)) {
            const asked = await askAt(github, homeKey, name);
            if (asked.ok) learn(name, { standing: asked.value });
          }
          soFar(now());
        }),
      );
      return now();
    },
    (again) => {
      const timer = setInterval(() => document.visibilityState === "visible" && again(), AGAIN_MS);
      window.addEventListener("focus", again);
      // while one is on its way every step of it is told; it is looked at when it is there
      const quiet = github.onChange((now) => !now.coming && again());
      return () => {
        clearInterval(timer);
        window.removeEventListener("focus", again);
        quiet();
      };
    },
  );
  looks.set(homeKey, shared);
  return shared;
}

/** Every repository with what is known of it; null until it was looked. */
export function useEvery(): Each[] | null {
  const { github, home } = usePart();
  return useShared(github ? lookOf(github, home.key) : null);
}
