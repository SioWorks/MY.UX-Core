import { type Offer, type Offers, type OnGitHub, onGitHub } from "../../shared/github";
import { NotFetched } from "./fetching";
import { againstOf, askGh, askNews, type Copy, ghHere, readNews, toGitHub } from "./github";

// WHAT A PERSON HAS ON GITHUB, TO CHOOSE FROM: their own repositories, those they forked, and those
// they follow, which there is to give a repository a star. Asked for only when they are to be chosen
// from; nothing of it comes into the home by it, and nothing of it is written down.

const REPOSITORY = `
        name owner { login } description isPrivate isArchived isFork pushedAt
        parent { nameWithOwner defaultBranchRef { name } }
        latestRelease { name tagName }`;

/** The two lists, a page at a time: the person's own and their organisations', the last changed first; those they gave a star, the last one first. */
const LISTS = {
  own: `query($after: String) {
  viewer {
    login
    list: repositories(
      first: 100, after: $after, orderBy: { field: PUSHED_AT, direction: DESC },
      affiliations: [OWNER, ORGANIZATION_MEMBER], ownerAffiliations: [OWNER, ORGANIZATION_MEMBER]
    ) {
      pageInfo { hasNextPage endCursor }
      nodes {${REPOSITORY}
      }
    }
  }
}`,
  starred: `query($after: String) {
  viewer {
    login
    list: starredRepositories(
      first: 100, after: $after, orderBy: { field: STARRED_AT, direction: DESC }
    ) {
      pageInfo { hasNextPage endCursor }
      nodes {${REPOSITORY}
      }
    }
  }
}`,
};
type List = keyof typeof LISTS;

type Page = {
  data?: {
    viewer?: {
      login: string;
      list: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: ({
          name: string;
          owner: { login: string };
          description: string | null;
          isPrivate: boolean;
          isArchived: boolean;
          isFork: boolean;
          pushedAt: string | null;
          parent: { nameWithOwner: string; defaultBranchRef: { name: string } | null } | null;
          latestRelease: { name: string | null; tagName: string } | null;
        } | null)[];
      };
    };
  };
};

/** One page of a list: what is on it, which of them can be held against an original, and where the next begins; null when the answer is none. */
export function readPage(
  answer: string,
  of: List,
): { all: Offer[]; copies: Copy[]; next: string | null } | null {
  let said: NonNullable<Page["data"]>["viewer"];
  try {
    said = (JSON.parse(answer) as Page).data?.viewer;
  } catch {
    return null;
  }
  if (!said) return null;
  const all: Offer[] = [];
  const copies: Copy[] = [];
  for (const r of said.list.nodes) {
    const repository: OnGitHub | null =
      r && onGitHub(`https://github.com/${r.owner.login}/${r.name}`);
    if (!r || !repository) continue;
    const kind = of === "starred" ? "followed" : r.isFork ? "forked" : "mine";
    all.push({
      kind,
      name: repository.name,
      owner: repository.owner === said.login ? null : repository.owner,
      link: repository.link,
      words: r.description ?? "",
      isPrivate: r.isPrivate,
      atRest: r.isArchived,
      copyOf: r.parent?.nameWithOwner ?? null,
      changed: r.pushedAt,
      version: r.latestRelease && (r.latestRelease.name || r.latestRelease.tagName),
    });
    const against = againstOf(r.parent);
    if (kind === "forked" && against) copies.push({ fork: repository, against });
  }
  const { hasNextPage, endCursor } = said.list.pageInfo;
  return { all, copies, next: hasNextPage ? endCursor : null };
}

/** The most pages of a list asked for, a hundred repositories each. */
const MOST_PAGES = 5;
/** How many forks are held against their originals in one question, and how many at all: those changed last. */
const AT_ONCE = 20;
const MOST_COPIES = 100;

/** `findGh` finds GitHub's program, `ask` asks it. */
export function keepOffers(findGh = ghHere, ask = askGh) {
  const hear = toGitHub(findGh, ask);
  let listing: Promise<Offers> | null = null;
  /** The forks of the last list. */
  let copies: Copy[] = [];

  async function list(of: List) {
    const all: Offer[] = [];
    const found: Copy[] = [];
    let after: string | null = null;
    for (let page = 0; page < MOST_PAGES; page++) {
      const said: Record<string, string> = after ? { after } : {};
      const heard = await hear({ query: LISTS[of], said }, (answer) => readPage(answer, of));
      // a list broken off halfway is no list
      if ("why" in heard) throw new NotFetched(heard.why);
      all.push(...heard.all);
      found.push(...heard.copies);
      after = heard.next;
      if (!after) break;
    }
    return { all, copies: found, more: after !== null };
  }

  async function askAll(): Promise<Offers> {
    const [own, starred] = await Promise.all([list("own"), list("starred")]);
    copies = own.copies.slice(0, MOST_COPIES);
    // a star on one's own is no other repository
    const theirs = new Set(own.all.map((c) => c.link));
    return {
      all: [...own.all, ...starred.all.filter((c) => !theirs.has(c.link))],
      more: [
        ...(own.more ? (["mine", "forked"] as const) : []),
        ...(starred.more ? (["followed"] as const) : []),
      ],
    };
  }

  return {
    /** All there is to choose from; asked for anew each time, once for all who ask at once. */
    all(): Promise<Offers> {
      listing ??= askAll().finally(() => {
        listing = null;
      });
      return listing;
    },

    /** How many commits are new in the originals of the forks last listed, by the fork's link; one GitHub cannot compare is left out. */
    async news(): Promise<Record<string, number>> {
      const asked = copies;
      const parts = Array.from({ length: Math.ceil(asked.length / AT_ONCE) }, (_, i) =>
        asked.slice(i * AT_ONCE, (i + 1) * AT_ONCE),
      );
      const told = await Promise.all(
        parts.map(async (part) => {
          const heard = await hear(askNews(part), (a) => readNews(a, part.length), true);
          return part.map(({ fork }, i) => ({
            link: fork.link,
            fresh: Array.isArray(heard) ? heard[i]?.fresh : undefined,
          }));
        }),
      );
      return Object.fromEntries(
        told.flat().flatMap(({ link, fresh }) => (fresh === undefined ? [] : [[link, fresh]])),
      );
    },
  };
}
