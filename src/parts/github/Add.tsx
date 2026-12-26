import {
  Button,
  Field,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type Offer,
  type Offers,
  Panel,
  usePart,
} from "@myux/kit";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { newThere, when } from "./words";

/** How a repository of theirs stands to the home: in it, on its page alone, on its list and not here, the home itself, or not at all. */
export type Stands = "here" | "followed" | "away" | "itself" | null;

/** What a button does with a repository: brings it, or puts it on the page without its files. */
type Does = "fetch" | "follow";
const DOES: Record<Does, { words: string; of: (title: string) => string }> = {
  fetch: { words: "Fetch it", of: (title) => `Fetch ${title}` },
  follow: { words: "Put on the page", of: (title) => `Put ${title} on the page` },
};

/** What was there to choose from when it was last told, and what was new in the originals: shown at once the next time, while GitHub is asked anew. */
let lastTold: Offers | null = null;
let lastNews: Record<string, number> = {};

const isLink = (words: string) => /github\.com|:\/\/|^(?:git|gh)\s|^git@/i.test(words.trim());

/** Whether every word looked for is in what a repository says of itself. */
const has = ({ owner, name, words, copyOf }: Offer, looked: string) => {
  const all = `${owner ?? ""}/${name} ${words} ${copyOf ?? ""}`.toLowerCase();
  return looked
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
};

/** One's own is known by its name; before another's stands whose it is, or it is said beneath. */
const titleOf = ({ kind, owner, name }: Offer) =>
  owner && kind !== "followed" ? `${owner}/${name}` : name;

const about = (offer: Offer, news: number | undefined) => {
  const { kind, owner, name, isPrivate, atRest, copyOf, version, words, changed } = offer;
  const said =
    kind === "followed"
      ? [owner && `${owner}/${name}`, version, words]
      : [
          isPrivate && "private",
          atRest && "at rest",
          copyOf && `from ${copyOf}`,
          newThere(news),
          words,
          changed && `changed ${when(changed)}`,
        ];
  return said.filter(Boolean).join(" · ");
};

const IN_SHORT: Partial<Record<NonNullable<Stands>, string>> = {
  here: "in your home",
  itself: "your home itself",
  followed: "on the page",
};

/** What can be done with one, as it stands; null where nothing is left to do. */
const doesTo = ({ kind }: Offer, at: Stands): Does | null => {
  if (at === "here" || at === "itself") return null;
  if (kind !== "followed") return "fetch";
  // on the list it has its card already, and the card fetches it
  return at ? null : "follow";
};

/** Some of the person's repositories, under what they have in common. */
function Group({
  name,
  all,
  more,
  shown,
  news,
  stands,
  onDo,
}: {
  name: string;
  all: number;
  /** GitHub has more of them than are here. */
  more: boolean;
  shown: Offer[];
  news: Record<string, number>;
  stands: (link: string) => Stands;
  onDo: (does: Does, link: string) => void;
}) {
  const count = `${all.toLocaleString()}${more ? "+" : ""}`;
  return (
    <section aria-label={name}>
      <h3>
        {name}{" "}
        <span>{shown.length === all ? count : `${shown.length.toLocaleString()} of ${count}`}</span>
      </h3>
      <ul className="github-mines">
        {shown.map((offer) => {
          const at = stands(offer.link);
          const does = doesTo(offer, at);
          const title = titleOf(offer);
          const said = about(offer, news[offer.link]);
          return (
            <li key={offer.link} className="github-mine">
              <div>
                <b title={title}>{title}</b>
                <small title={said}>{said}</small>
              </div>
              {does ? (
                <Button aria-label={DOES[does].of(title)} onClick={() => onDo(does, offer.link)}>
                  {DOES[does].words}
                </Button>
              ) : (
                <em>{(at && IN_SHORT[at]) ?? "on the page"}</em>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Where a repository is chosen: what the person has on GitHub to look through — their own, those they
 * forked, those with their star — and a field that looks among them, or takes a link to any other. What kept one from coming stands under the field, the
 * link still there. Without GitHub's own program the field alone is there, for links.
 */
export function Add({
  failed,
  stands,
  onFetch,
  onFollow,
  onDone,
  onClose,
}: {
  failed: { link: string; reason: GitHubRefusal } | null;
  stands: (link: string) => Stands;
  /** Fetches it; answers with what refused it, if anything did. */
  onFetch: (link: string) => Promise<GitHubRefusal | null>;
  /** Puts it on the page without its files; answers in the same way. */
  onFollow: (link: string) => Promise<GitHubRefusal | null>;
  /** The repository is there, and nothing else was begun in this field. */
  onDone: () => void;
  onClose: () => void;
}) {
  const { github: asked } = usePart();
  const [typed, setTyped] = useState(failed?.link ?? "");
  const [refused, setRefused] = useState(failed?.reason ?? null);
  const [busy, setBusy] = useState(false);
  /** Those being put on the page: one after the other may be, and each only once. */
  const putting = useRef(new Set<string>());
  const [offers, setOffers] = useState(lastTold);
  const [news, setNews] = useState(lastNews);
  const [untold, setUntold] = useState<GitHubRefusal | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const told = await asked?.offers();
      if (!told) return;
      if (told.ok) lastTold = told.value;
      if (gone) return;
      if (told.ok) setOffers(told.value);
      setUntold(told.ok ? null : told.reason);
      if (!told.ok || !told.value.all.some((o) => o.kind === "forked")) return;
      // the lists stand; what is new in the originals takes a second question
      const fresh = await asked?.news();
      if (!fresh?.ok) return;
      lastNews = fresh.value;
      if (!gone) setNews(fresh.value);
    })();
    return () => {
      gone = true;
    };
  }, [asked]);

  const looked = typed.trim();
  const all = offers?.all;
  const shown = all && looked && !isLink(looked) ? all.filter((o) => has(o, looked)) : all;
  // what the button, and Enter, do: fetch the link; else what the one repository the words leave over
  // is there for; and words nothing answers to may still name one of somebody else's
  const [first, ...more] = shown ?? [];
  let target: { does: Does; link: string } | null = null;
  if (looked && (isLink(looked) || !first)) target = { does: "fetch", link: looked };
  else if (looked && first && !more.length) {
    const does = doesTo(first, stands(first.link));
    if (does) target = { does, link: first.link };
  }

  /** Puts one on the page. The next can be asked for at once; it is there before the engine has said so. */
  const put = async (link: string) => {
    if (putting.current.has(link)) return;
    putting.current.add(link);
    setRefused(null);
    const why = await onFollow(link);
    putting.current.delete(link);
    if (field.current && why) setRefused(why);
  };
  const act = async (does: Does, link: string) => {
    if (does === "follow") return put(link);
    setBusy(true);
    setRefused(null);
    const why = await onFetch(link);
    // gone since, or gone on to another: what came of this one is not its business any more
    if (!field.current) return;
    setBusy(false);
    if (field.current.value !== typed) return;
    setRefused(why);
    // it is to be seen coming
    if (!why) onDone();
  };
  const groups = [
    { name: "Mine", kind: "mine" },
    { name: "Forked", kind: "forked" },
    { name: "Followed", kind: "followed" },
  ] as const;

  return (
    <Panel as="div" className="github-add">
      <form
        className="github-ask"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (target && !busy) void act(target.does, target.link);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <Field
          ref={field}
          autoFocus
          aria-label="The repository's link on GitHub"
          placeholder={
            offers ? "Search your GitHub, or paste a link" : "github.com/name/repository"
          }
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setRefused(null);
          }}
        />
        <Button main type="submit" disabled={busy || !target}>
          {DOES[target?.does ?? "fetch"].words}
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </form>
      {refused && (
        <p role="status">
          {GITHUB_REFUSED[refused]}
          {refused === "no-git" && <Button onClick={() => void asked?.gitPage()}>Get git</Button>}
        </p>
      )}
      {offers && shown && (
        <div className="github-choose">
          {groups.map(({ name, kind }) => {
            const many = offers.all.filter((o) => o.kind === kind).length;
            return (
              many > 0 && (
                <Group
                  key={kind}
                  name={name}
                  all={many}
                  more={offers.more.includes(kind)}
                  shown={shown.filter((o) => o.kind === kind)}
                  news={news}
                  stands={stands}
                  onDo={(does, link) => void act(does, link)}
                />
              )
            );
          })}
        </div>
      )}
      {!offers && !untold && <p className="github-asking">Asking GitHub for your repositories</p>}
      {untold && !refused && (
        <p role="note">
          {GITHUB_REFUSED[untold]}
          {untold === "no-gh" && (
            <Button onClick={() => void asked?.ghPage()}>Get GitHub's program</Button>
          )}
        </p>
      )}
    </Panel>
  );
}
