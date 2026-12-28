import {
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  HOME_ITSELF,
  Panel,
  sameRepository,
  useAsked,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { Add, type Stands } from "./Add";
import { Card, type Tray } from "./Card";
import { Followed } from "./Followed";
import { New } from "./New";
import type { View } from "./Open";
import { isUnseen, useRepositories, useSeen } from "./repositories";
import { Account, SignIn } from "./SignIn";
import { Waits } from "./Waits";
import { Way } from "./Way";
import { type Told, type Waiting, whatWaits } from "./words";
import { YearOf } from "./YearOf";

/** The repository that stands open, kept while other pages are looked at. */
let lastOpen: string | null = null;
/** And what of it was looked at: the next one opened shows the same. */
let lastView: View = "about";

/** The page: the home itself, where it is on GitHub, then every repository, each as its way, the one added last on top; while there is none, the way itself across the whole of it. */
export function GitHubPage() {
  const { asked, now, unread, look, letGo, round } = useRepositories();
  const [doing, setDoing] = useState<"add" | "new" | "sign-in" | null>(null);
  // once a repository sets out the field has done its work; one that does not arrive opens it again
  const sets = now?.coming != null;
  useEffect(() => {
    if (sets) setDoing(null);
  }, [sets]);
  const [opened, setOpened] = useState(lastOpen);
  lastOpen = opened;
  const [view, setView] = useState(lastView);
  lastView = view;
  // GitHub's own program is one for all repositories: whoever is signed in there stands once, over
  // the page, and so does what is missing
  const [who, setWho] = useState<string | null>(null);
  const [missing, setMissing] = useState<GitHubRefusal | null>(null);
  const [plain, setPlain] = useState(false);
  const lookWho = useCallback(async () => {
    const r = await asked.who();
    if (!r.ok) return;
    setWho(r.value.who);
    setMissing(r.value.missing);
  }, [asked]);
  useEffect(() => void lookWho(), [lookWho]);
  const onAbout = useCallback(
    (why: GitHubRefusal | null) => {
      // another reason is one repository's own, and says nothing of the program
      if (why === "no-gh" || why === "gh-sign-in") void lookWho();
    },
    [lookWho],
  );
  // what each card knows of its repository, put together: what waits in all of them stands on top
  const [known, setKnown] = useState<Record<string, Pick<Told, "standing" | "about">>>({});
  const onKnown = useCallback(
    (name: string, standing: Told["standing"], about: Told["about"]) =>
      setKnown((was) => ({ ...was, [name]: { standing, about } })),
    [],
  );
  const { seen, see } = useSeen(usePart().home.key);
  const all = now?.repositories;
  useEffect(() => {
    for (const { name, link, followed } of all ?? []) {
      const about = known[name]?.about;
      if (!followed || !about) continue;
      // the version there is when one begins to follow is no news, nor that there is none; and what
      // was looked at is none any more
      if (seen[link] === undefined || opened === name) see(link, about.releases[0]?.name ?? "");
    }
  }, [all, known, seen, see, opened]);
  const [go, setGo] = useState<{ name: string; tray: Tray } | null>(null);
  const places = useRef(new Map<string, HTMLLIElement>());
  /** To where it is done with: a tray under the way, or the repository opened at its place. */
  const goTo = useCallback((name: string, what: Waiting["what"] | null, how: ScrollBehavior) => {
    if (what === "commit" || what === "push" || what === "original") setGo({ name, tray: what });
    else {
      setOpened(name);
      if (what && what !== "version") setView(what === "newest" ? "about" : what);
    }
    requestAnimationFrame(() =>
      places.current.get(name)?.scrollIntoView({ block: "start", behavior: how }),
    );
  }, []);
  // asked for by the menu at the tab or on the deck: one repository, or what waits in it, once the list is there; or the field for a new one
  const place = useAsked();
  const reached = useRef<number | null>(null);
  useEffect(() => {
    if (!place || !now || reached.current === place.at) return;
    reached.current = place.at;
    if (place.place === "add") setDoing("add");
    else {
      // "repository:beans", "commit:beans"
      const cut = place.place.indexOf(":");
      const what = place.place.slice(0, cut);
      goTo(
        place.place.slice(cut + 1),
        what === "repository" ? null : (what as Waiting["what"]),
        "instant",
      );
    }
  }, [place, now, goTo]);
  if (unread)
    return (
      <Panel className="github-page empty">
        <p role="status">{GITHUB_REFUSED[unread]}</p>
      </Panel>
    );
  if (!now) return null;

  const { coming, failed } = now;
  // those with files first, those only followed under them; the one added last on top of each
  const added = now.repositories.toReversed();
  const cards = [...added.filter((p) => !p.followed), ...added.filter((p) => p.followed)];
  // one that is new comes on top, where it will stand; one on the list already comes in its place
  if (coming && !cards.some((p) => p.name === coming.name))
    cards.unshift({ name: coming.name, link: coming.link, here: false, followed: false });
  // the home itself, where it is on GitHub, before all it holds
  if (now.home)
    cards.unshift({ name: HOME_ITSELF, link: now.home.link, here: true, followed: false });
  // one that did not arrive opens the field again, whatever was looked at meanwhile
  const open = coming ? null : failed ? "add" : doing;

  const waits = whatWaits(
    cards.map(({ name, link, followed }) => {
      const its = known[name];
      return {
        name,
        title: name === HOME_ITSELF ? (now.home?.name ?? name) : name,
        standing: its?.standing ?? null,
        about: its?.about ?? null,
        isNew: followed && isUnseen(seen, link, its?.about ?? null),
      };
    }),
  );
  /** Answers with what refused it, if anything did; stopped by hand, nothing did. */
  const fetch = async (link: string) => {
    const r = await asked.fetch(link);
    return r.ok || r.reason === "stopped" ? null : r.reason;
  };
  /** How one of the person's repositories stands to this home. */
  const stands = (link: string): Stands => {
    if (now.home && sameRepository(now.home.link, link)) return "itself";
    const on = now.repositories.find((p) => sameRepository(p.link, link));
    return on ? (on.here ? "here" : on.followed ? "followed" : "away") : null;
  };
  /** Puts one on the page without its files. */
  const follow = async (link: string) => {
    const r = await asked.follow(link);
    return r.ok ? null : r.reason;
  };
  /** A folder that is here already, its git leading to GitHub: on the list as it stands. */
  const put = async (link: string) => {
    const why = await fetch(link);
    if (!why) setDoing(null);
    return why;
  };
  const stop = () => {
    setDoing(null);
    letGo();
  };

  return (
    <div className="github-page">
      <div className="github-bar">
        <Button
          main
          aria-expanded={open === "add"}
          disabled={coming !== null}
          onClick={() => setDoing("add")}
        >
          + Add from GitHub
        </Button>
        {who && (
          <Button
            aria-expanded={open === "new"}
            disabled={coming !== null}
            onClick={() => setDoing(open === "new" ? null : "new")}
          >
            + New repository
          </Button>
        )}
        {who ? (
          <Account
            who={who}
            plain={plain}
            onOut={() => {
              setPlain(false);
              setDoing(null);
              void lookWho().then(look);
            }}
          />
        ) : (
          missing && (
            <Button
              className="github-last"
              aria-expanded={open === "sign-in"}
              onClick={() => setDoing(open === "sign-in" ? null : "sign-in")}
            >
              Sign in to GitHub
            </Button>
          )
        )}
      </div>
      {open === "add" && (
        <Add
          failed={failed}
          stands={stands}
          onFetch={fetch}
          onFollow={follow}
          onDone={() => setDoing(null)}
          onClose={stop}
        />
      )}
      {open === "new" && who && (
        <New who={who} onMade={() => setDoing(null)} onPut={put} onClose={() => setDoing(null)} />
      )}
      {open === "sign-in" && missing && (
        <SignIn
          why={missing}
          onSignedIn={(now) => {
            setPlain(now.plain);
            setDoing(null);
            void lookWho().then(look);
          }}
          onClose={() => setDoing(null)}
        />
      )}
      {cards.length > 0 ? (
        <div className="github-scroll">
          <Waits all={waits} onGo={(name, what) => goTo(name, what, "smooth")} />
          {who && <YearOf round={round} />}
          <div className="github-head">
            <div className="github-heads">
              <span>In my home</span>
              <span>On GitHub</span>
              <span>Out in the world</span>
            </div>
          </div>
          <ul className="github-list" aria-label="Repositories">
            {cards.map((repository, i) => {
              const comes = coming?.name === repository.name ? coming : null;
              const its = {
                repository,
                busy: coming !== null,
                order: i,
                round,
                open: opened === repository.name,
                onOpen: () => setOpened(opened === repository.name ? null : repository.name),
                onFetch: () => void fetch(repository.link),
                onForget: () => void asked.forget(repository.name).then(look),
                onAbout,
                onKnown,
              };
              return (
                <li
                  key={repository.name}
                  ref={(place) => {
                    if (place) places.current.set(repository.name, place);
                    else places.current.delete(repository.name);
                  }}
                >
                  {repository.followed && !comes ? (
                    <Followed {...its} />
                  ) : (
                    <Card
                      {...its}
                      home={repository.name === HOME_ITSELF ? now.home?.name : undefined}
                      coming={comes}
                      view={view}
                      go={go?.name === repository.name ? go : null}
                      onView={setView}
                      onStop={stop}
                      onOut={() => {
                        setOpened(null);
                        look();
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <Panel aria-label="The way" className="github-empty">
          <Way />
        </Panel>
      )}
    </div>
  );
}
