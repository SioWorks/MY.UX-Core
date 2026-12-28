import {
  HOME_ITSELF,
  type PartGitHub,
  type Repository,
  type SharedLook,
  shareLook,
  usePart,
  useShared,
} from "@myux/kit";
import type { Each } from "./lines";
import { AGAIN_MS, isOld, isUnseen, seenVersions, tell } from "./repositories";

// WHAT THE DECK KNOWS of the repositories: every one of them, looked at once for all its pieces.
// What is known already stands there at once; what GitHub says comes as it is told. GitHub is asked
// no more than by the page: its last answer holds for a few minutes.

type Told = Pick<Each, "standing" | "about">;

/** The home itself, those with files, the one added last first, and those only followed after them. */
function inTheirOrder(home: { name: string; link: string } | null, listed: Repository[]) {
  const added = listed.toReversed();
  return [
    ...(home
      ? [{ name: HOME_ITSELF, title: home.name, link: home.link, here: true, followed: false }]
      : []),
    ...[...added.filter((p) => !p.followed), ...added.filter((p) => p.followed)].map((p) => ({
      ...p,
      title: p.name,
    })),
  ];
}

/** One for each home: what is known of one says nothing of another. */
const looks = new Map<string, SharedLook<Each[]>>();

function lookOf(github: PartGitHub, homeKey: string): SharedLook<Each[]> {
  const there = looks.get(homeKey);
  if (there) return there;
  const told = new Map<string, Told>();
  const shared = shareLook<Each[]>(
    async (soFar) => {
      const r = await github.all();
      if (!r.ok) return null;
      const all = inTheirOrder(r.value.home, r.value.repositories);
      const now = (): Each[] => {
        const seen = seenVersions(homeKey);
        return all.map((p) => {
          const { standing = null, about = null } = told.get(p.name) ?? {};
          const isNew = p.followed && isUnseen(seen, p.link, about);
          return { ...p, standing: p.here ? standing : null, about, isNew };
        });
      };
      const learn = (name: string, more: Partial<Told>) =>
        told.set(name, { standing: null, about: null, ...told.get(name), ...more });
      // the first look says at once which there are
      if (!told.size) soFar(now());
      for (const { name } of all.filter((p) => p.here)) {
        const stands = await github.stand(name);
        if (!stands.ok) continue;
        learn(name, { standing: stands.value });
        tell(name, stands.value);
      }
      soFar(now());
      await Promise.all(
        all.map(async ({ name, here }) => {
          const about = await github.about(name, false);
          if (about.ok) learn(name, { about: about.value });
          const standing = told.get(name)?.standing;
          if (here && standing && isOld(standing.there)) {
            const asked = await github.ask(name);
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
