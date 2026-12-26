import path from "node:path";
import {
  app,
  BrowserWindow,
  clipboard,
  type IpcMainInvokeEvent,
  ipcMain,
  net,
  safeStorage,
  shell,
} from "electron";
import { aiOf } from "../shared/ai";
import { CHANNEL, type Change, type HomeResult, type Result } from "../shared/bridge";
import type { GitHubResult, Sent, TakenBack } from "../shared/github";
import { aiService } from "./ai";
import { keepChecking } from "./checking";
import { keepCommitting } from "./committing";
import { keepCreating } from "./creating";
import { clearAside, keepRepositories, linkOf, NotFetched } from "./fetching";
import { foundationSet, makeFoundation, readFoundation } from "./foundation";
import { gitHere } from "./git";
import { isPlace, keepAbout } from "./github";
import { Refused } from "./guard";
import {
  addModule,
  currentHome,
  dropColours,
  followColour,
  makeHome,
  moveColours,
  openHome,
  readChoices,
  readyHome,
  setColour,
  setLook,
  setModel,
  switchPart,
} from "./home";
import { choosePicture, pictureData } from "./look";
import { keepLooking } from "./looking";
import { brainHolds, makeFolder, moveEntry, trashBrain, trashEntry } from "./moves";
import {
  allNotes,
  BRAINS,
  listBrains,
  listNotes,
  makeBrain,
  pointedFrom,
  readNote,
  searchNotes,
} from "./notes";
import { keepOffers } from "./offers";
import { keepOwn } from "./own";
import { keepPushing } from "./pushing";
import { keepReleasing } from "./releasing";
import { gitHubRoom, makeGitHubRoom } from "./room";
import { keepKeys } from "./safe";
import { DEVICE_PAGE, keepSigning } from "./signing";
import { keepStanding } from "./standing";
import { keepTaking } from "./taking";
import { stopWatching, watchHome } from "./watch";
import { keepWritten } from "./written";
import { keepYear } from "./year";

// THE BRIDGE, the engine's side: every request the window may make, each one
// checked here — who asks, what it hands over — before the guards see it.

/** Only the main page of one of our own windows may ask. */
function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || event.senderFrame !== event.sender.mainFrame) {
    throw new Error("a request from outside MY.UX's own window");
  }
  return win;
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function tellWindows(change: Change): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(CHANNEL.changed, change);
}

async function startWatch(): Promise<void> {
  const home = await readyHome();
  if (home) {
    watchHome(home, tellWindows);
    // what a start that ended badly left half fetched
    await clearAside(home).catch(aside);
  } else stopWatching();
}

/** Where git, and gh, are had, for every system. */
const GIT_PAGE = "https://git-scm.com/downloads";
const GH_PAGE = "https://cli.github.com";

async function afterHome(result: HomeResult): Promise<HomeResult> {
  if (result.ok) await startWatch();
  return result;
}

/** A request about notes: needs a ready home, and turns a guard's refusal into a reason. */
async function withHome<T>(work: (home: string) => Promise<T>): Promise<Result<T>> {
  const home = await readyHome();
  if (!home) return { ok: false, reason: "no-home" };
  try {
    return { ok: true, value: await work(home) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason };
    // the computer's own no — a file in use, a full disk, no right to it — is said, not thrown
    if (typeof (error as NodeJS.ErrnoException)?.code === "string") {
      console.error(error);
      return { ok: false, reason: "computer" };
    }
    throw error;
  }
}

/** A request about repositories: refused with a reason of their own, or one of the guards'. */
async function withGitHub<T>(work: (home: string) => Promise<T>): Promise<GitHubResult<T>> {
  let reason: NotFetched["reason"] | null = null;
  const done = await withHome((home) =>
    work(home).catch((error) => {
      if (!(error instanceof NotFetched)) throw error;
      reason = error.reason;
      return null;
    }),
  );
  if (reason) return { ok: false, reason };
  return done as GitHubResult<T>;
}

/** Into the system's bin; it may refuse: a file still in use, no bin on that disk. */
const toBin = (full: string): Promise<void> =>
  shell.trashItem(full).catch((error) => {
    console.error(error);
    throw new Refused("bin");
  });

/** Beside the thing asked for: what fails here is no refusal of that. */
const aside = (error: unknown): void => console.error(error);

const nameOf = (at: string) => (at.split("/").pop() ?? at).replace(/\.md$/i, "");

export function openBridge(): void {
  const written = keepWritten(path.join(app.getPath("userData"), "written.json"));
  const own = keepOwn(
    app.getAppPath(),
    path.join(app.getPath("userData"), "own-seen.json"),
    app.getVersion(),
  );
  const ai = aiService(
    keepKeys(path.join(app.getPath("userData"), "keys.json"), safeStorage),
    // through the computer's own way to the internet, its proxy included
    (url, init) => net.fetch(url, init),
  );
  const repositories = keepRepositories((now) => {
    for (const win of BrowserWindow.getAllWindows())
      win.webContents.send(CHANNEL.githubChanged, now);
  });
  const standing = keepStanding();
  const github = keepAbout();
  const offers = keepOffers();
  const signing = keepSigning();
  const creating = keepCreating(repositories);
  const checking = keepChecking();
  const taking = keepTaking();
  const releasing = keepReleasing();
  const years = keepYear();
  const committing = keepCommitting(gitHere, (full) => shell.trashItem(full));
  const looking = keepLooking();
  const pushing = keepPushing();
  ipcMain.handle(CHANNEL.homeCurrent, (event) => {
    windowOf(event);
    return currentHome();
  });
  ipcMain.handle(CHANNEL.homeMake, async (event) => afterHome(await makeHome(windowOf(event))));
  ipcMain.handle(CHANNEL.homeOpen, async (event) => afterHome(await openHome(windowOf(event))));

  ipcMain.handle(CHANNEL.brainsList, (event) => {
    windowOf(event);
    return withHome((home) => listBrains(home));
  });
  ipcMain.handle(CHANNEL.brainsMake, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => makeBrain(home, name));
  });
  ipcMain.handle(CHANNEL.brainsHolds, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => brainHolds(home, name));
  });
  ipcMain.handle(CHANNEL.brainsTrash, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const gone = await trashBrain(home, name, toBin);
      await written.gone(home, `${BRAINS}/${gone}`);
      await dropColours(home, `${BRAINS}/${gone}`).catch(aside);
      return gone;
    });
  });
  ipcMain.handle(CHANNEL.choicesRead, (event) => {
    windowOf(event);
    return withHome((home) => readChoices(home));
  });
  ipcMain.handle(CHANNEL.choicesSwitch, (event, id: unknown, on: unknown) => {
    windowOf(event);
    if (!isText(id) || typeof on !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => switchPart(home, id, on));
  });
  ipcMain.handle(CHANNEL.choicesAdd, (event, id: unknown, added: unknown) => {
    windowOf(event);
    if (!isText(id) || typeof added !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => addModule(home, id, added));
  });
  ipcMain.handle(CHANNEL.lookChoose, (event) => {
    const win = windowOf(event);
    return withHome((home) => choosePicture(home, win));
  });
  ipcMain.handle(CHANNEL.lookPicture, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => pictureData(home, relative));
  });
  ipcMain.handle(CHANNEL.choicesLook, (event, look: unknown) => {
    windowOf(event);
    return withHome((home) => setLook(home, look));
  });
  ipcMain.handle(CHANNEL.choicesModel, (event, use: unknown, model: unknown) => {
    windowOf(event);
    return withHome((home) => setModel(home, use, model));
  });
  ipcMain.handle(CHANNEL.choicesColour, (event, at: unknown, given: unknown) => {
    windowOf(event);
    if (!isText(at)) return { ok: false, reason: "outside" };
    return withHome((home) => setColour(home, at, given));
  });
  ipcMain.handle(CHANNEL.choicesFollow, (event, from: unknown, to: unknown) => {
    windowOf(event);
    if (!isText(from) || !isText(to)) return { ok: false, reason: "outside" };
    return withHome((home) => followColour(home, from, to));
  });
  ipcMain.handle(CHANNEL.aiState, (event) => {
    windowOf(event);
    return ai.state();
  });
  ipcMain.handle(CHANNEL.aiAddKey, (event, id: unknown, key: unknown) => {
    windowOf(event);
    return ai.addKey(id, key);
  });
  ipcMain.handle(CHANNEL.aiRemoveKey, (event, id: unknown) => {
    windowOf(event);
    return ai.removeKey(id);
  });
  ipcMain.handle(CHANNEL.aiKeysPage, async (event, id: unknown) => {
    windowOf(event);
    // only these addresses, never one the window hands over
    const page = aiOf(id)?.keysPage;
    if (page) await shell.openExternal(page).catch((error) => console.error(error));
    return null;
  });
  ipcMain.handle(CHANNEL.aiCorrect, async (event, text: unknown) => {
    windowOf(event);
    const chosen = await withHome((home) => readChoices(home));
    return ai.correct(text, chosen.ok ? chosen.value.ai : {});
  });
  ipcMain.handle(CHANNEL.aiDescribe, async (event, name: unknown, files: unknown) => {
    windowOf(event);
    const paths = Array.isArray(files) ? files.filter(isText) : [];
    const changes = await withGitHub((home) =>
      committing.inWords(home, isText(name) ? name : "", paths),
    );
    if (!changes.ok) return { ok: false, why: "moved-on" };
    // something in it looks like a key: nothing of it is sent
    if (changes.value === null) return { ok: false, why: "holds-key" };
    const chosen = await withHome(readChoices);
    return ai.describe(changes.value, chosen.ok ? chosen.value.ai : {});
  });
  ipcMain.handle(CHANNEL.aiRelease, async (event, name: unknown) => {
    windowOf(event);
    const commits = await withGitHub((home) => releasing.inWords(home, isText(name) ? name : ""));
    if (!commits.ok) return { ok: false, why: "moved-on" };
    if (commits.value === null) return { ok: false, why: "holds-key" };
    const chosen = await withHome(readChoices);
    return ai.release(commits.value, chosen.ok ? chosen.value.ai : {});
  });
  ipcMain.handle(CHANNEL.notesAll, (event) => {
    windowOf(event);
    return withHome((home) => allNotes(home));
  });
  ipcMain.handle(CHANNEL.notesSearch, (event, query: unknown) => {
    windowOf(event);
    if (!isText(query)) return { ok: true, value: [] };
    return withHome((home) => searchNotes(home, query.slice(0, 200)));
  });
  ipcMain.handle(CHANNEL.notesPointedFrom, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => pointedFrom(home, relative, await foundationSet(home)));
  });
  ipcMain.handle(CHANNEL.notesFoundation, (event) => {
    windowOf(event);
    return withHome((home) => readFoundation(home));
  });
  ipcMain.handle(CHANNEL.notesMakeFoundation, (event, why: unknown) => {
    windowOf(event);
    return withHome(async (home) => {
      const made = await makeFoundation(home);
      if (isText(why)) for (const file of made) await written.wrote(home, file, null, "", why);
      return made;
    });
  });
  ipcMain.handle(CHANNEL.notesMakeFolder, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => makeFolder(home, relative));
  });
  ipcMain.handle(CHANNEL.notesMove, (event, from: unknown, to: unknown) => {
    windowOf(event);
    if (!isText(from) || !isText(to)) return { ok: false, reason: "outside" };
    return withHome(async (home) => {
      const [old, now] = [nameOf(from), nameOf(to)];
      const why = old === now ? `${old} moved` : `${old} is now ${now}`;
      const mended: Parameters<typeof written.wrote>[] = [];
      const done = await moveEntry(home, from, to, async (file, before, after) => {
        mended.push([home, file, before, after, why]);
      });
      await written.moved(home, from, done.path);
      for (const one of mended) await written.wrote(...one);
      await moveColours(home, from, done.path).catch(aside);
      return done;
    });
  });
  ipcMain.handle(CHANNEL.notesTrash, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => {
      const gone = await trashEntry(home, relative, toBin);
      await written.gone(home, gone);
      await dropColours(home, gone).catch(aside);
      return gone;
    });
  });
  ipcMain.handle(CHANNEL.notesList, (event, brain: unknown) => {
    windowOf(event);
    if (!isText(brain)) return { ok: false, reason: "name" };
    return withHome((home) => listNotes(home, brain));
  });
  ipcMain.handle(CHANNEL.notesRead, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => readNote(home, relative));
  });
  ipcMain.handle(
    CHANNEL.notesSave,
    (event, relative: unknown, text: unknown, basedOn: unknown, why: unknown) => {
      windowOf(event);
      if (!isText(relative)) return { ok: false, reason: "outside" };
      if (!isText(text)) return { ok: false, reason: "not-text" };
      if (basedOn !== null && !isText(basedOn)) return { ok: false, reason: "changed" };
      return withHome((home) =>
        written.save(home, relative, text, basedOn, isText(why) ? why : undefined),
      );
    },
  );
  ipcMain.handle(CHANNEL.notesWritten, (event) => {
    windowOf(event);
    return withHome((home) => written.all(home));
  });
  ipcMain.handle(CHANNEL.notesAccept, (event, paths: unknown) => {
    windowOf(event);
    const files = Array.isArray(paths) ? paths.filter(isText) : [];
    return withHome(async (home) => {
      await written.accept(home, files);
      return null;
    });
  });

  ipcMain.handle(CHANNEL.githubRoom, (event) => {
    windowOf(event);
    return withHome((home) => gitHubRoom(home));
  });
  ipcMain.handle(CHANNEL.githubMakeRoom, (event) => {
    windowOf(event);
    return withHome((home) => makeGitHubRoom(home));
  });

  ipcMain.handle(CHANNEL.githubAll, (event) => {
    windowOf(event);
    return withGitHub((home) => repositories.all(home));
  });
  ipcMain.handle(CHANNEL.githubFetch, (event, link: unknown) => {
    windowOf(event);
    if (!isText(link)) return { ok: false, reason: "no-link" };
    return withGitHub((home) => repositories.fetch(home, link.slice(0, 2000)));
  });
  ipcMain.handle(CHANNEL.githubFollow, (event, link: unknown) => {
    windowOf(event);
    if (!isText(link)) return { ok: false, reason: "no-link" };
    return withGitHub((home) => repositories.follow(home, link.slice(0, 2000)));
  });
  ipcMain.handle(CHANNEL.githubOffers, (event) => {
    windowOf(event);
    return withGitHub(() => offers.all());
  });
  ipcMain.handle(CHANNEL.githubNews, (event) => {
    windowOf(event);
    return withGitHub(() => offers.news());
  });
  ipcMain.handle(CHANNEL.githubStop, async (event) => {
    windowOf(event);
    await repositories.stop();
    return null;
  });
  /** A request about one repository, named as on the list: the window hands over no folder and no address. */
  const aboutOne = <T>(
    channel: string,
    work: (home: string, name: string, ...more: unknown[]) => Promise<T>,
  ) =>
    ipcMain.handle(channel, (event, name: unknown, ...more: unknown[]) => {
      windowOf(event);
      if (!isText(name)) return { ok: false, reason: "name" };
      return withGitHub((home) => work(home, name, ...more));
    });
  aboutOne(CHANNEL.githubForget, repositories.forget);
  aboutOne(CHANNEL.githubTakeOut, (home, name) =>
    repositories.takeOut(home, name, (full) => shell.trashItem(full)),
  );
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
  aboutOne(CHANNEL.githubPush, async (home, name, upTo, seen): Promise<Sent> => {
    const held = await pushing.push(
      home,
      name,
      isText(upTo) ? upTo : "",
      isText(seen) ? seen : null,
    );
    return held ? { held } : { held, standing: await standing.ask(home, name) };
  });
  aboutOne(CHANNEL.githubShowFolder, async (home, name) => {
    const refused = await shell.openPath(await standing.folder(home, name));
    if (!refused) return null;
    console.error(refused);
    throw new Refused("computer");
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
  aboutOne(CHANNEL.githubTakeIn, async (home, name, number) => {
    await taking.takeIn(home, name, Number(number));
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
  ipcMain.handle(CHANNEL.githubYear, (event) => {
    windowOf(event);
    return withGitHub(() => years.year());
  });
  ipcMain.handle(CHANNEL.githubWho, (event) => {
    windowOf(event);
    return withGitHub(() => signing.who());
  });
  ipcMain.handle(CHANNEL.githubSignIn, (event) => {
    windowOf(event);
    return withGitHub(() => signing.signIn());
  });
  ipcMain.handle(CHANNEL.githubSignInPage, async (event) => {
    windowOf(event);
    if (!signing.busy()) return null;
    await clipboard.writeText(await signing.signIn());
    await shell.openExternal(DEVICE_PAGE).catch(aside);
    return null;
  });
  ipcMain.handle(CHANNEL.githubSignedIn, (event) => {
    windowOf(event);
    return withGitHub(async () => {
      const now = await signing.signedIn();
      github.forget();
      years.forget();
      return now;
    });
  });
  ipcMain.handle(CHANNEL.githubNameMe, (event) => {
    windowOf(event);
    return withGitHub(async () => {
      await signing.nameMe();
      return null;
    });
  });
  ipcMain.handle(CHANNEL.githubStopSignIn, async (event) => {
    windowOf(event);
    await signing.stop();
    return null;
  });
  ipcMain.handle(CHANNEL.githubSignOut, (event) => {
    windowOf(event);
    return withGitHub(async () => {
      await signing.signOut();
      github.forget();
      years.forget();
      return null;
    });
  });
  ipcMain.handle(CHANNEL.githubLoose, (event) => {
    windowOf(event);
    return withGitHub((home) => creating.loose(home));
  });
  ipcMain.handle(CHANNEL.githubCreate, (event, wanted: unknown) => {
    windowOf(event);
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
  ipcMain.handle(CHANNEL.githubGitPage, async (event) => {
    windowOf(event);
    await shell.openExternal(GIT_PAGE).catch(aside);
    return null;
  });
  ipcMain.handle(CHANNEL.githubGhPage, async (event) => {
    windowOf(event);
    await shell.openExternal(GH_PAGE).catch(aside);
    return null;
  });
  // MY.UX closed while a repository comes, or gets its newest: git is ended first, what it brought of
  // a repository not yet whole cleared away
  app.on("will-quit", (event) => {
    if (!repositories.busy() && !standing.busy() && !pushing.busy() && !signing.busy()) return;
    event.preventDefault();
    void Promise.allSettled([
      repositories.stop(),
      standing.stop(),
      pushing.stop(),
      signing.stop(),
    ]).finally(() => app.quit());
  });

  ipcMain.handle(CHANNEL.ownRead, (event) => {
    windowOf(event);
    return own.read();
  });
  ipcMain.handle(CHANNEL.ownSeen, async (event, names: unknown) => {
    windowOf(event);
    await own.seen(Array.isArray(names) ? names.filter(isText) : []);
    return null;
  });

  void startWatch();
}
