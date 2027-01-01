import path from "node:path";
import { app, shell } from "electron";
import {
  BORROWED,
  insideLink,
  LOOKED,
  type LookedAt,
  type LookFor,
  type News,
  partsOf,
  type Review,
} from "../../shared/borrowed";
import { CHANNEL } from "../../shared/bridge";
import { onGitHub } from "../../shared/github";
import { isSkillAi, type Toolbox } from "../../shared/skills";
import { clearComing } from "../disk/coming";
import { Refused } from "../disk/guard";
import { NotFetched } from "../github/fetching";
import type { LastSeen } from "../notes/lastseen";
import { gitHere } from "../programs/git";
import { inTurn } from "../programs/programs";
import {
  begunOf,
  besidesBorrowed,
  borrowedSets,
  boxId,
  inUse,
  sameParts,
  stayAt,
  switchBox,
  switchedFor,
  switchPart,
  takeParts,
  throwOut,
} from "../skills/borrowed";
import { wantedOf } from "../skills/care";
import {
  accountConnectors,
  accountSets,
  aisHere,
  connectorsHere,
  markOf,
  minded,
  NO_MIND,
  notedAt,
  type Placed,
  type Places,
  pluginsHere,
  switchPlugin,
  wantsIn,
} from "../skills/computer";
import {
  atOnceIn,
  type Fetched,
  fetchState,
  hidesIn,
  letGo,
  letGoNow,
  licenceFor,
  lookInto,
  newestOf,
} from "../skills/fetched";
import { findIn, listOfClaude } from "../skills/finding";
import { bringHome, looseSets, makeOwn } from "../skills/loose";
import { makeSkill, makeSkillsRoom, mySkills, skillsRoom, switchSkill } from "../skills/mine";
import { bothOf, isLater, keepNothingNew, type Newer, newerOf } from "../skills/news";
import { readMine, readOf } from "../skills/reading";
import { answer, aside, isText, toBin, withGitHub, withHome } from "./answers";

// SKILLS, CONNECTORS AND PLUGINS, asked for. This is the one place that looks outside the home for them,
// at the folders each AI keeps its own in, and it writes there one thing alone: the shortcut that
// switches one of the person's skills on, or one taken from others. Where a thing lies stays in here:
// the window names it, and is told what is in it.

/** Where an account of Claude keeps its connectors, and beside them its skills and plugins. */
const ACCOUNT_PAGE = "https://claude.ai/customize/connectors";

/** How long what lies outside the home is not even asked for its mark: a few looks in a row are one. */
const HOLDS_MS = 5000;

const places = (): Places => {
  // a check says where to look, so that it never comes near a person's own
  const scratch = process.env.MYUX_PLACES;
  return scratch
    ? {
        own: scratch,
        apps: path.join(scratch, "apps"),
        bin: path.join(scratch, "bin", process.platform === "win32" ? "claude.exe" : "claude"),
      }
    : { own: app.getPath("home"), apps: app.getPath("appData") };
};

/** `seen`: how each note was last seen; one MY.UX made is known from the first. `passed`: the file that says in which states nothing was new. */
export function answerSkills(seen: LastSeen, passed: string) {
  async function lookOutside(where: Places) {
    const [mind, account] = await Promise.all([minded(where), accountConnectors(where)]);
    const [here, plugins, sets, own] = await Promise.all([
      aisHere(where),
      pluginsHere(where, mind, account),
      accountSets(where, mind, account),
      connectorsHere(where, mind),
    ]);
    return {
      here,
      mind,
      program: plugins.program,
      sets: [...plugins.sets, ...sets],
      own,
      account,
    };
  }
  /** The last look, and the mark of what lay there as it began. */
  let outside: { at: number; mark: string; found: ReturnType<typeof lookOutside> } | null = null;

  /**
   * What lies outside. A look starts Claude's own program and reads every plugin, its mark a few small
   * files: so the last look will do for as long as the mark is the same. `holds`: for how long not even
   * that is asked for.
   */
  async function found(where = places(), holds = HOLDS_MS): ReturnType<typeof lookOutside> {
    const had = outside;
    if (had && Date.now() - had.at <= holds) return had.found;
    const mark = await markOf(where);
    // somebody else looked meanwhile
    if (outside && outside !== had) return outside.found;
    if (outside && outside.mark === mark) {
      outside.at = Date.now();
      return outside.found;
    }
    const now = { at: Date.now(), mark, found: lookOutside(where) };
    outside = now;
    // one that failed is no look
    now.found.catch(() => {
      if (outside === now) outside = null;
    });
    return now.found;
  }

  async function look(home: string, anew = false): Promise<Toolbox> {
    const where = places();
    if (anew) outside = null;
    const { here, mind, program, sets: all, own, account } = await found(where);
    const sets = await besidesBorrowed(home, all);
    const [borrowed, begun] = await Promise.all([
      borrowedSets(home, where.own, mind, account).then((all) => told(home, all)),
      begunOf(home),
    ]);
    const connectors = [...own, ...account.map(({ host: _, abilities: __, ...c }) => c)];
    const names = connectors.map((c) => c.name);
    const mine = await mySkills(home, where.own, {
      wants: (text) => wantsIn(text, names),
      opened: (name) => mind.opened?.(name) ?? null,
    });
    const loose = await looseSets(where.own, mind, names);
    const boxes = borrowed.map((b) => b.held?.box);
    return {
      mine: mine.map((skill) => {
        const began = begun[skill.folder];
        return began && boxes.includes(began) ? { ...skill, began } : skill;
      }),
      sets: [...borrowed, ...loose, ...sets].map(({ folder: _, ...set }) => set),
      wanted: await wantedOf(home, borrowed),
      connectors,
      here,
      // written anew with the same in it, the app's note is younger all the same
      noted: await notedAt(where),
      program,
    };
  }

  /** One of what came together, by its number: only that one is read, where it lies in the home. */
  async function setAt(home: string, id: string): Promise<Placed | undefined> {
    const { own } = places();
    if (id.startsWith(boxId("")))
      return (await borrowedSets(home, own, NO_MIND, [], id.slice(boxId("").length)))[0];
    const { sets } = await found(places(), Number.POSITIVE_INFINITY);
    return [...sets, ...(await looseSets(own, NO_MIND, []))].find((s) => s.id === id);
  }

  answer(CHANNEL.skillsRoom, () => withHome(skillsRoom));
  answer(CHANNEL.skillsMakeRoom, () => withHome(makeSkillsRoom));
  answer(CHANNEL.skillsLook, (anew) => withHome((home) => look(home, anew === true)));
  answer(CHANNEL.skillsMark, async () => {
    const now = await markOf(places());
    // once something changed, the next look is a new one
    if (outside && outside.mark !== now) outside = null;
    return now;
  });
  // what is read was looked at just before: that look holds, until something changed or another one is asked for
  answer(CHANNEL.skillsRead, (from, file) => {
    if (!isText(file) || (from !== null && !isText(from))) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      if (from === null) return readMine(home, file);
      const set = from === LOOKED ? (looked?.newer?.set ?? looked?.set) : await setAt(home, from);
      if (!set) throw new Refused("missing");
      return readOf(set, set.folder, file);
    });
  });
  answer(CHANNEL.skillsCan, (name) => {
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome(async () => {
      const { account } = await found(places(), Number.POSITIVE_INFINITY);
      return account.find((c) => c.name === name)?.abilities ?? [];
    });
  });
  answer(CHANNEL.skillsMake, (name, line) => {
    if (!isText(name) || !isText(line)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const made = await makeSkill(home, name, line);
      void seen.wrote(home, made, null, "");
      return made;
    });
  });
  answer(CHANNEL.skillsSwitch, (folder, ai, on) => {
    if (!isText(folder) || !isSkillAi(ai)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await switchSkill(home, places().own, folder, ai, on === true);
      return null;
    });
  });
  answer(CHANNEL.skillsPlugin, (id, on) => {
    if (!isText(id)) return { ok: false, reason: "name" };
    return withHome(async () => {
      const done = await switchPlugin(places(), id, on === true);
      outside = null;
      if (!done) throw new Refused("computer");
      return null;
    });
  });

  // ---- from GitHub: found, looked at, and taken

  /** `newer`: it is the newer state of one that is held, and only of the parts that were taken. */
  type Looked = { fetched: Fetched; path: string; set: Placed | null; newer?: Newer };
  /** What is looked at, and the look that is on its way: one at a time. */
  let looked: Looked | null = null;
  let going: AbortController | null = null;
  app.on("will-quit", () => looked && letGoNow(looked.fetched));

  /** What is new in what is held, as it was found last: for each, the state held and the newest one, and what lies between them. */
  const known = new Map<string, { held: string; newest: string; news: News | null }>();
  const nothingNew = keepNothingNew(passed);
  const keyOf = (home: string, box: string) => JSON.stringify([home, box]);
  /** The same sets, each with what is new in it, unless the person stays with what is there. */
  function told(home: string, borrowed: Placed[]): Placed[] {
    return borrowed.map((set) => {
      const { held } = set;
      const found = held && known.get(keyOf(home, held.box));
      const isNew = found?.news && found.held === held?.commit && found.newest !== held.stay;
      return held && isNew ? { ...set, held: { ...held, news: found.news } } : set;
    });
  }
  /** The state that counts as the newest of one: the last that was reviewed, where the list says so of it, else the last there is. */
  async function newestFor(held: { from: string; path: string }, signal: AbortSignal) {
    const at = onGitHub(held.from);
    if (!at) throw new Refused("missing");
    const listed = (await listOfClaude(places())).find(
      (o) => o.from === held.from && o.path === held.path,
    );
    return { link: at.link, ref: listed?.commit ?? (await newestOf(at.link, gitHere, signal)) };
  }
  async function heldAs(home: string, box: string) {
    const { mind, account } = await found(places(), Number.POSITIVE_INFINITY);
    const [set] = await borrowedSets(home, places().own, mind, account, box);
    if (!set?.held?.from || !/^[0-9a-f]{40}$/.test(set.held.commit)) throw new Refused("missing");
    return { set, held: { ...set.held, from: set.held.from }, mind, account };
  }
  async function askNews(home: string): Promise<void> {
    const { signal } = new AbortController();
    const boxes = (await borrowedSets(home, places().own, NO_MIND, [])).flatMap((s) =>
      s.held?.from && s.held.commit ? s.held.box : [],
    );
    const few = inTurn(4);
    /** Why one of them could not be asked for: said at the end, and the others are asked all the same. */
    let no: unknown = null;
    /** The same for all of them, no line or no git: nobody else is asked for. */
    let isAll = false;
    const ask = async (box: string) => {
      if (isAll) return;
      await askOne(home, box, signal).catch((error) => {
        // a repository that is gone is one alone
        const isOne =
          error instanceof Refused ||
          (error instanceof NotFetched && !["offline", "no-git"].includes(error.reason));
        if (!isOne && !isAll) no = error;
        isAll ||= !isOne;
        no ??= error;
      });
    };
    await Promise.all(boxes.map((box) => few(() => ask(box))));
    await nothingNew.keep().catch(aside);
    if (no) throw no;
  }
  async function askOne(home: string, box: string, signal: AbortSignal): Promise<void> {
    const { set, held, mind, account } = await heldAs(home, box);
    const { link, ref } = await newestFor(held, signal);
    const key = keyOf(home, box);
    const last = known.get(key);
    if (last?.held === held.commit && last.newest === ref) return;
    const keep = (news: News | null) => known.set(key, { held: held.commit, newest: ref, news });
    const parts = partsOf(set).map(inUse).sort();
    if (
      ref === held.commit ||
      ref === held.stay ||
      (await nothingNew.has(key, [held.commit, ref, parts]))
    ) {
      keep(null);
      return;
    }
    const wanted = { link, from: held.from, ref, path: held.path };
    const fetched = await fetchState(wanted, gitHere, signal);
    try {
      const newer = isLater(fetched.made, held.made)
        ? await newerOf(set, fetched, mind, account)
        : null;
      keep(newer?.news ?? null);
      if (!newer) await nothingNew.say(key, [held.commit, ref, parts]);
    } catch (error) {
      // it is not there any more as it was taken: there is nothing to be had of it
      if (!(error instanceof Refused)) throw error;
      keep(null);
    } finally {
      await letGo(fetched).catch(aside);
    }
  }
  /** GitHub is not asked again within this time, unless the person wants it. */
  const NEWS_MS = 10 * 60_000;
  let news: { home: string; at: number; asked: Promise<void> } | null = null;
  function newsOf(home: string, anew: boolean): Promise<void> {
    if (!news || news.home !== home || anew || Date.now() - news.at > NEWS_MS) {
      const asked = (news?.asked ?? Promise.resolve()).catch(() => {}).then(() => askNews(home));
      news = { home, at: Date.now(), asked };
      // one that failed is asked again the next time
      asked.catch(() => {
        if (news?.asked === asked) news = null;
      });
    }
    return news.asked;
  }
  const newIn = (borrowed: Placed[]) => borrowed.filter((s) => s.held?.news).length;

  /** Where what is wanted lies, and in which state: that which was looked at for Claude's list, where it is from there. */
  async function whereIs(home: string, wanted: LookFor) {
    const list = await listOfClaude(places());
    if ("offer" in wanted) {
      const one = list.find((o) => o.id === wanted.offer);
      if (!one) throw new Refused("missing");
      return { ...one, ref: one.commit ?? "HEAD" };
    }
    if ("link" in wanted) {
      const at = onGitHub(wanted.link);
      if (!at) throw new NotFetched("no-link");
      return { link: at.link, from: `${at.owner}/${at.name}`, ...insideLink(wanted.link) };
    }
    if ("box" in wanted) {
      const { held } = await heldAs(home, wanted.box);
      const at = onGitHub(held.from);
      if (!at) throw new Refused("missing");
      return { link: at.link, from: held.from, ref: held.commit, path: held.path };
    }
    if ("news" in wanted) {
      const { held } = await heldAs(home, wanted.news);
      const last = known.get(keyOf(home, wanted.news));
      if (!last?.news) throw new Refused("missing");
      const at = onGitHub(held.from);
      if (!at) throw new Refused("missing");
      return { link: at.link, from: held.from, ref: last.newest, path: held.path };
    }
    throw new Refused("missing");
  }

  /** The same plugin, or one that brings the one skill this is. */
  const isTwice = (there: Placed, { called, skills }: Placed) =>
    there.called === called ||
    (skills.length === 1 && there.skills.some((s) => s.name === skills[0]?.name));

  async function lookAt(home: string, wanted: LookFor): Promise<LookedAt> {
    going?.abort();
    const mine = new AbortController();
    going = mine;
    const { mind, account, sets: all } = await found(places(), Number.POSITIVE_INFINITY);
    const sets = await besidesBorrowed(home, all);
    let now: { fetched: Fetched; path: string };
    if ("inner" in wanted) {
      if (!looked) throw new Refused("missing");
      now = {
        fetched: looked.fetched,
        path: [looked.path, wanted.inner].filter(Boolean).join("/"),
      };
    } else {
      const where = await whereIs(home, wanted);
      const { path: at } = where;
      const fetched = await fetchState(where, gitHere, mine.signal);
      const before = looked;
      looked = { fetched, path: at, set: null };
      if (before) void letGo(before.fetched).catch(aside);
      now = { fetched, path: at };
    }
    const { fetched, path: at } = now;
    const { several, set: whole } = await lookInto(fetched, at, mind, account);
    if (whole) looked = { fetched, path: at, set: whole };
    let newer: Newer | null = null;
    if ("news" in wanted) {
      newer = await newerOf((await heldAs(home, wanted.news)).set, fetched, mind, account);
      if (!newer) throw new Refused("missing");
      looked = { fetched, path: at, set: newer.whole, newer };
    }
    const set = newer?.set ?? whole;
    const list = await listOfClaude(places());
    // looked through was one state of it, and no other
    const review: Review | null =
      list.find((o) => o.from === fetched.from && o.path === at && o.commit === fetched.commit)
        ?.review ?? null;
    const borrowed = await borrowedSets(home, places().own, mind, account);
    const its = borrowed.find((b) => b.held?.from === fetched.from && b.held.path === at);
    const { folder: _, root: __, ...shown } = set ?? { folder: "" };
    return {
      from: fetched.from,
      path: at,
      commit: fetched.commit,
      several,
      set: set && (shown as LookedAt["set"]),
      licence: set ? await licenceFor(fetched, at, set) : { kind: "none", name: "" },
      review,
      hides: set ? await hidesIn(set) : [],
      atOnce: set ? await atOnceIn(set) : [],
      held: its?.held
        ? { box: its.held.box, parts: whole ? sameParts(its, whole).parts : [] }
        : null,
      isBlocked: Boolean(
        set?.called && (await switchedFor(home, places().own, set.called, "claude")) === "taken",
      ),
      twice: (set && sets.find((s) => s.enabled && isTwice(s, set))?.name) ?? null,
      ...(newer ? { news: newer.news } : {}),
    };
  }

  answer(CHANNEL.skillsFind, (words) => {
    if (!isText(words)) return { ok: false, reason: "name" };
    return withHome(async () => findIn(await listOfClaude(places()), words.slice(0, 200)));
  });
  answer(CHANNEL.skillsLookAt, (wanted) => {
    const [[kind, name] = []] = Object.entries((wanted ?? {}) as Record<string, unknown>);
    if (!isText(name) || !["offer", "link", "inner", "box", "news"].includes(kind ?? ""))
      return { ok: false, reason: "name" };
    return withGitHub((home) => lookAt(home, { [kind as string]: name } as LookFor));
  });
  answer(CHANNEL.skillsTake, (parts) => {
    if (parts !== null && (!Array.isArray(parts) || !parts.every(isText)))
      return { ok: false, reason: "name" };
    return withHome(async (home) => {
      if (!looked?.set) throw new Refused("missing");
      const wanted = (parts as string[] | null) ?? looked.newer?.parts ?? [];
      // what an earlier start left half made
      await clearComing(path.join(home, BORROWED));
      const { own } = places();
      const wasThere = (await borrowedSets(home, own, NO_MIND, [], looked.set.called)).length > 0;
      const box = await takeParts(home, own, { ...looked, set: looked.set }, wanted, toBin);
      // what is new is looked for again, among the parts that are held now
      known.delete(keyOf(home, box));
      news = null;
      // taken to be used: on for Claude, unless it was there and off, or something else has its name there
      if (!wasThere && (await aisHere(places())).includes("claude"))
        await switchBox(home, own, box, "claude", true).catch(aside);
      return boxId(box);
    });
  });
  answer(CHANNEL.skillsBox, (box, ai, on) => {
    if (!isText(box) || !isSkillAi(ai)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await switchBox(home, places().own, box, ai, on === true);
      return null;
    });
  });
  answer(CHANNEL.skillsPart, (box, part, on) => {
    if (!isText(box) || !isText(part)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await switchPart(home, places().own, box, part, on === true);
      return null;
    });
  });
  answer(CHANNEL.skillsThrowOut, (box) => {
    if (!isText(box)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await throwOut(home, places().own, box, toBin);
      return null;
    });
  });
  answer(CHANNEL.skillsNews, (anew) =>
    withGitHub(async (home) => {
      await newsOf(home, anew === true);
      return newIn(told(home, await borrowedSets(home, places().own, NO_MIND, [])));
    }),
  );
  answer(CHANNEL.skillsWaits, () =>
    withHome(async (home) => {
      const borrowed = told(home, await borrowedSets(home, places().own, NO_MIND, []));
      return { wanted: (await wantedOf(home, borrowed)).length, news: newIn(borrowed) };
    }),
  );
  answer(CHANNEL.skillsBoth, (file) => {
    if (!isText(file)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const newer = looked?.newer;
      if (!newer) throw new Refused("missing");
      return bothOf((await heldAs(home, newer.news.box)).set.folder, newer, file);
    });
  });
  answer(CHANNEL.skillsStay, (box) => {
    if (!isText(box)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const last = known.get(keyOf(home, box));
      if (last?.news) await stayAt(home, box, last.newest);
      return null;
    });
  });
  answer(CHANNEL.skillsBring, (ai, folder) => {
    if (!isSkillAi(ai) || !isText(folder)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await bringHome(home, places().own, ai, folder, toBin);
      outside = null;
      return null;
    });
  });
  answer(CHANNEL.skillsOwn, (box, part) => {
    if (!isText(box) || !isText(part)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const [set] = await borrowedSets(home, places().own, NO_MIND, [], box);
      if (!set) throw new Refused("missing");
      return makeOwn(home, places().own, set, part);
    });
  });
  answer(CHANNEL.skillsOnGitHub, async (box) => {
    const at =
      box === null && looked
        ? { from: looked.fetched.from, commit: looked.fetched.commit, path: looked.path }
        : await withHome(async (home) =>
            isText(box) ? (await borrowedSets(home, places().own, NO_MIND, [], box))[0] : undefined,
          ).then((r) => (r.ok ? r.value?.held : undefined));
    const repository = onGitHub(at?.from ?? "");
    if (at && repository && /^[0-9a-f]{40}$/.test(at.commit)) {
      const inside = at.path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
      await shell
        .openExternal(`${repository.link}/tree/${at.commit}${inside && `/${inside}`}`)
        .catch(aside);
    }
    return null;
  });
  answer(CHANNEL.skillsAccount, async () => {
    await shell.openExternal(ACCOUNT_PAGE).catch(aside);
    return null;
  });
  return { look };
}
