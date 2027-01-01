import { clipboard, shell } from "electron";
import { CHANNEL } from "../../shared/bridge";
import type { Sent, TakenBack } from "../../shared/github";
import { keepChecking } from "../github/checking";
import { keepCommitting } from "../github/committing";
import { keepCreating } from "../github/creating";
import { keepRepositories, linkOf } from "../github/fetching";
import { isPlace, keepAbout } from "../github/github";
import { keepLooking } from "../github/looking";
import { keepOffers } from "../github/offers";
import { keepPushing } from "../github/pushing";
import { keepReleasing } from "../github/releasing";
import { gitHubRoom, makeGitHubRoom } from "../github/room";
import { DEVICE_PAGE, keepSigning } from "../github/signing";
import { keepStanding } from "../github/standing";
import { keepTaking } from "../github/taking";
import { keepYear } from "../github/year";
import { gitHere } from "../programs/git";
import { answer, aside, intoBin, isText, tellWindows, withGitHub, withHome } from "./answers";

// THE REPOSITORIES, asked for: git on this computer, and GitHub through gh. The window names a
// repository as it stands on the list, and hands over no folder and no address.

/** Where git, and gh, are had, for every system. */
const GIT_PAGE = "https://git-scm.com/downloads";
const GH_PAGE = "https://cli.github.com";

export function answerGitHub() {
  const repositories = keepRepositories((now) => tellWindows(CHANNEL.githubChanged, now));
  const standing = keepStanding();
  const github = keepAbout();
  const offers = keepOffers();
  const signing = keepSigning();
  const creating = keepCreating(repositories);
  const checking = keepChecking();
  const taking = keepTaking();
  const releasing = keepReleasing();
  const years = keepYear();
  const committing = keepCommitting(gitHere, intoBin);
  const looking = keepLooking();
  const pushing = keepPushing();
  /** Ends what is on its way for the repositories, lets a commit be made to its end, and waits until nothing of it is left. */
  const endWork = () =>
    Promise.allSettled([
      ...[repositories.stop(), standing.stop(), pushing.stop(), signing.stop()],
      committing.finished(),
    ]);

  answer(CHANNEL.githubRoom, () => withHome((home) => gitHubRoom(home)));
  answer(CHANNEL.githubMakeRoom, () => withHome((home) => makeGitHubRoom(home)));
  answer(CHANNEL.githubAll, () => withGitHub((home) => repositories.all(home)));
  answer(CHANNEL.githubFetch, (link) => {
    if (!isText(link)) return { ok: false, reason: "no-link" };
    return withGitHub((home) => repositories.fetch(home, link.slice(0, 2000)));
  });
  answer(CHANNEL.githubFollow, (link) => {
    if (!isText(link)) return { ok: false, reason: "no-link" };
    return withGitHub((home) => repositories.follow(home, link.slice(0, 2000)));
  });
  answer(CHANNEL.githubOffers, () => withGitHub(() => offers.all()));
  answer(CHANNEL.githubNews, () => withGitHub(() => offers.news()));
  answer(CHANNEL.githubStop, async () => {
    await repositories.stop();
    return null;
  });

  /** A request about one repository, named as on the list: the window hands over no folder and no address. */
  const aboutOne = <T>(
    channel: string,
    work: (home: string, name: string, ...more: unknown[]) => Promise<T>,
  ) =>
    answer(channel, (name, ...more) => {
      if (!isText(name)) return { ok: false, reason: "name" };
      return withGitHub((home) => work(home, name, ...more));
    });
  aboutOne(CHANNEL.githubForget, repositories.forget);
  aboutOne(CHANNEL.githubTakeOut, (home, name) => repositories.takeOut(home, name, intoBin));
  aboutOne(CHANNEL.githubStand, standing.stand);
  aboutOne(CHANNEL.githubAsk, standing.ask);
  aboutOne(CHANNEL.githubInside, standing.inside);
  aboutOne(CHANNEL.githubNewest, standing.newest);
  aboutOne(CHANNEL.githubChanges, committing.changes);
  aboutOne(CHANNEL.githubCommit, async (home, name, files, words, seen): Promise<Sent> => {
    const paths = Array.isArray(files) ? files.filter(isText) : [];
    const held = await committing.commit(
      home,
      name,
      paths,
      isText(words) ? words : "",
      isText(seen) ? seen : null,
    );
    return held ? { held } : { held, standing: await standing.stand(home, name) };
  });
  aboutOne(CHANNEL.githubUndo, async (home, name, file) => {
    await committing.undo(home, name, isText(file) ? file : "");
    return standing.stand(home, name);
  });
  aboutOne(CHANNEL.githubTakeBack, async (home, name, id): Promise<TakenBack> => {
    const words = await committing.takeBack(home, name, isText(id) ? id : "");
    return { standing: await standing.stand(home, name), words };
  });
  aboutOne(CHANNEL.githubLines, (home, name, file, commit) =>
    looking.lines(home, name, isText(file) ? file : "", isText(commit) ? commit : null),
  );
  aboutOne(CHANNEL.githubHistory, (home, name, from, after) =>
    looking.history(home, name, isText(from) ? from : null, Number(after)),
  );
  aboutOne(CHANNEL.githubInCommit, (home, name, id) =>
    looking.inCommit(home, name, isText(id) ? id : ""),
  );
  aboutOne(CHANNEL.githubOutgoing, pushing.outgoing);
  aboutOne(CHANNEL.githubPush, async (home, name, shown, seen): Promise<Sent> => {
    const { to, branch, upTo } = (shown ?? {}) as Record<string, unknown>;
    const held = await pushing.push(
      home,
      name,
      {
        to: isText(to) ? to : "",
        branch: isText(branch) ? branch : "",
        upTo: isText(upTo) ? upTo : "",
      },
      isText(seen) ? seen : null,
    );
    return held ? { held } : { held, standing: await standing.ask(home, name) };
  });
  aboutOne(CHANNEL.githubShowFolder, async (home, name) => {
    // shown where it lies, never opened: a Mac starts a folder whose name ends in .app
    shell.showItemInFolder(await standing.folder(home, name));
    return null;
  });
  aboutOne(CHANNEL.githubAbout, (home, name, again) => github.about(home, name, again === true));
  aboutOne(CHANNEL.githubShowPage, async (home, name, of) => {
    const page = isPlace(of)
      ? await github.place(home, name, of)
      : await linkOf(home, name, gitHere);
    if (page) await shell.openExternal(page).catch(aside);
    return null;
  });
  aboutOne(CHANNEL.githubChecks, checking.checks);
  aboutOne(CHANNEL.githubWhyFailed, (home, name, check) =>
    checking.why(home, name, isText(check) ? check : ""),
  );
  aboutOne(CHANNEL.githubRunAgain, async (home, name, check) => {
    await checking.again(home, name, isText(check) ? check : "");
    return null;
  });
  aboutOne(CHANNEL.githubShowCheck, async (home, name, check) => {
    const page = await checking.page(home, name, isText(check) ? check : "");
    if (page) await shell.openExternal(page).catch(aside);
    return null;
  });
  aboutOne(CHANNEL.githubProposals, taking.proposals);
  aboutOne(CHANNEL.githubProposedLines, (home, name, number, file) =>
    taking.lines(home, name, Number(number), isText(file) ? file : ""),
  );
  aboutOne(CHANNEL.githubTakeIn, async (home, name, number, upTo) => {
    await taking.takeIn(home, name, Number(number), isText(upTo) ? upTo : "");
    return standing.ask(home, name);
  });
  aboutOne(CHANNEL.githubTurnDown, async (home, name, number, back) => {
    await taking.turnDown(home, name, Number(number), back === true);
    return null;
  });
  aboutOne(CHANNEL.githubShowProposal, async (home, name, number) => {
    await shell.openExternal(await taking.page(home, name, Number(number))).catch(aside);
    return null;
  });
  aboutOne(CHANNEL.githubFromOriginal, async (home, name) => {
    await taking.fromOriginal(home, name);
    return standing.ask(home, name);
  });
  aboutOne(CHANNEL.githubReleases, releasing.releases);
  aboutOne(CHANNEL.githubPublish, async (home, name, wanted) => {
    const { id, tag, words, draft } = (wanted ?? {}) as Record<string, unknown>;
    await releasing.publish(home, name, {
      id: typeof id === "number" ? id : null,
      tag: isText(tag) ? tag : "",
      words: isText(words) ? words : "",
      // only what is said to be for everybody is
      draft: draft !== false,
    });
    return null;
  });
  aboutOne(CHANNEL.githubShowRelease, async (home, name, id) => {
    const page = await releasing.page(home, name, Number(id));
    if (page) await shell.openExternal(page).catch(aside);
    return null;
  });

  answer(CHANNEL.githubYear, () => withGitHub(() => years.year()));
  answer(CHANNEL.githubWho, () => withGitHub(() => signing.who()));
  answer(CHANNEL.githubSignIn, () => withGitHub(() => signing.signIn()));
  answer(CHANNEL.githubSignInPage, async () => {
    if (!signing.busy()) return null;
    await clipboard.writeText(await signing.signIn());
    await shell.openExternal(DEVICE_PAGE).catch(aside);
    return null;
  });
  answer(CHANNEL.githubSignedIn, () => {
    return withGitHub(async () => {
      const now = await signing.signedIn();
      github.forget();
      years.forget();
      return now;
    });
  });
  answer(CHANNEL.githubNameMe, () => {
    return withGitHub(async () => {
      await signing.nameMe();
      return null;
    });
  });
  answer(CHANNEL.githubStopSignIn, async () => {
    await signing.stop();
    return null;
  });
  answer(CHANNEL.githubSignOut, () => {
    return withGitHub(async () => {
      await signing.signOut();
      github.forget();
      years.forget();
      return null;
    });
  });
  answer(CHANNEL.githubLoose, () => withGitHub((home) => creating.loose(home)));
  answer(CHANNEL.githubCreate, (wanted) => {
    const { name, words, isPublic, folder } = (wanted ?? {}) as Record<string, unknown>;
    return withGitHub(async (home) => {
      await creating.create(home, {
        name: isText(name) ? name : "",
        words: isText(words) ? words : "",
        // private, whatever else is said, unless it is plainly to be public
        isPublic: isPublic === true,
        folder: isText(folder) ? folder : null,
      });
      return repositories.all(home);
    });
  });
  answer(CHANNEL.githubGitPage, async () => {
    await shell.openExternal(GIT_PAGE).catch(aside);
    return null;
  });
  answer(CHANNEL.githubGhPage, async () => {
    await shell.openExternal(GH_PAGE).catch(aside);
    return null;
  });

  return {
    /** What changed, and what came since the last version, in words for an AI. */
    words: { ofChanges: committing.inWords, ofRelease: releasing.inWords },
    busy: () => [repositories, standing, pushing, signing, committing].some((its) => its.busy()),
    endWork,
  };
}
